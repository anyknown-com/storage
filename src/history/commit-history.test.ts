import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, onTestFinished } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Json } from "../seal";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";
import { readSetting } from "../setting/read-setting";
import { writeSetting } from "../setting/write-setting";
import type { Store } from "../store";
import { clearViews } from "./clear-views";
import { commitHistory, viewCapBytes, ViewTooLargeError } from "./commit-history";
import { browseHeaders, memberPage, resolveHeader } from "./read-history";
import type { ArchiveDelta } from "./types";

const ann = "00000000-0000-0000-0000-000000000001";

async function database(): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  const store = await testStore(query);

  onTestFinished(() => expectSealed(query, "history_archive"));

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return store;
}

async function startView(store: Store, value: Json = { through: 0 }) {
  await writeSetting(store, { personId: ann, name: "view:main", base: 0, value });
}

const delta = (id: string, atMs: number, members: string[]): ArchiveDelta => ({
  id,
  atMs,
  kind: "keep",
  line: { text: id },
  members,
});

async function counts(store: Store) {
  const [row] = await store.query<{ headers: number; members: number }>(
    `select (select count(*)::int from history_archive) as headers,
      (select count(*)::int from history_member) as members`,
  );

  return row;
}

const membersOf = (index: number) =>
  Array.from({ length: (index % 3) + 1 }, (_, member) => `e-${index}-${member}`);

const entriesOf = async (store: Store, id: string) =>
  (await memberPage(store, ann, 0, id, null, 10)).items.map(({ entryId }) => entryId);

describe("commitHistory", () => {
  it("lost CAS leaves no header", async () => {
    const store = await database();

    await startView(store);
    await writeSetting(store, { personId: ann, name: "view:main", base: 1, value: { through: 5 } });

    expect(
      await commitHistory(store, ann, 0, 1, { through: 9 }, [delta("c-1", 1000, ["e-1"])]),
    ).toBe(false);
    expect(await counts(store)).toEqual({ headers: 0, members: 0 });
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 2,
      value: { through: 5 },
    });
  });

  it("injected member failure restores old view", async () => {
    const store = await database();

    await startView(store);

    await expect(
      commitHistory(store, ann, 0, 1, { through: 9 }, [
        delta("c-good", 1000, ["e-1", "e-2"]),
        delta("c-bad", 2000, ["e-3", "e-3"]),
      ]),
    ).rejects.toThrow(/history_member/);
    expect(await counts(store)).toEqual({ headers: 0, members: 0 });
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 1,
      value: { through: 0 },
    });
  });

  it("stale epoch", async () => {
    const store = await database();

    await startView(store);

    expect(await commitHistory(store, ann, 1, 1, { through: 9 }, [delta("c-1", 1000, [])])).toBe(
      false,
    );

    await store.query("update person set deleting_at = now() where id = $1", [ann]);

    expect(await commitHistory(store, ann, 0, 1, { through: 9 }, [delta("c-1", 1000, [])])).toBe(
      false,
    );
    expect(await counts(store)).toEqual({ headers: 0, members: 0 });
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 1,
      value: { through: 0 },
    });
  });

  it("late duplicate preserves order", async () => {
    const store = await database();

    await startView(store);

    expect(
      await commitHistory(store, ann, 0, 1, { through: 1 }, [delta("c-1", 1000, ["e-a", "e-b"])]),
    ).toBe(true);
    expect(
      await commitHistory(store, ann, 0, 2, { through: 2 }, [
        delta("c-1", 5000, ["e-b", "e-c", "e-a", "e-d"]),
      ]),
    ).toBe(true);

    expect(await entriesOf(store, "c-1")).toEqual(["e-a", "e-b", "e-c", "e-d"]);
    expect(await resolveHeader(store, ann, 0, "c-1")).toEqual({
      id: "c-1",
      atMs: 1000,
      kind: "keep",
      line: { text: "c-1" },
    });
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 3,
      value: { through: 2 },
    });
  });

  it("a delta without a line keeps the stored line", async () => {
    const store = await database();

    await startView(store);

    expect(
      await commitHistory(store, ann, 0, 1, { through: 1 }, [delta("c-1", 1000, ["e-a"])]),
    ).toBe(true);
    expect(
      await commitHistory(store, ann, 0, 2, { through: 2 }, [
        { ...delta("c-1", 2000, ["e-b"]), line: null },
      ]),
    ).toBe(true);

    expect(await entriesOf(store, "c-1")).toEqual(["e-a", "e-b"]);
    expect(await resolveHeader(store, ann, 0, "c-1")).toEqual({
      id: "c-1",
      atMs: 1000,
      kind: "keep",
      line: { text: "c-1" },
    });

    expect(
      await commitHistory(store, ann, 0, 3, { through: 3 }, [
        { ...delta("c-1", 3000, []), line: { text: "renamed" } },
      ]),
    ).toBe(true);

    expect(await resolveHeader(store, ann, 0, "c-1")).toEqual({
      id: "c-1",
      atMs: 1000,
      kind: "keep",
      line: { text: "renamed" },
    });
  });

  it("a commit erases archives of an older epoch", async () => {
    const store = await database();
    const bob = "00000000-0000-0000-0000-000000000002";

    await startView(store);
    await store.query("insert into person (id, email, purge_epoch) values ($1, $2, 2)", [
      bob,
      "bob@example.com",
    ]);
    await store.query("update person set purge_epoch = 2 where id = $1", [ann]);

    for (const person of [ann, bob]) {
      await store.query(
        "insert into history_archive (person_id, epoch, id, at_ms, kind) values ($1, 1, 'c-old', 500, 'keep')",
        [person],
      );
      await store.query(
        "insert into history_member (person_id, epoch, id, ordinal, entry_id) values ($1, 1, 'c-old', 0, 'e-old')",
        [person],
      );
    }

    expect(
      await commitHistory(store, ann, 2, 1, { through: 1 }, [delta("c-new", 1000, ["e-new"])]),
    ).toBe(true);

    const rows = (table: string) =>
      store.query(
        `select person_id as "personId", epoch::int, id from ${table} order by person_id`,
      );

    expect(await rows("history_archive")).toEqual([
      { personId: ann, epoch: 2, id: "c-new" },
      { personId: bob, epoch: 1, id: "c-old" },
    ]);
    expect(await rows("history_member")).toEqual([
      { personId: ann, epoch: 2, id: "c-new" },
      { personId: bob, epoch: 1, id: "c-old" },
    ]);
  });

  it("a commit of 200 deltas keeps each line and member order", async () => {
    const store = await database();
    const ids = Array.from({ length: 200 }, (_, index) => `c-${index}`);

    await startView(store);

    expect(
      await commitHistory(
        store,
        ann,
        0,
        1,
        { through: 1 },
        ids.map((id, index) => delta(id, 1000 + index, membersOf(index))),
      ),
    ).toBe(true);

    for (const index of [0, 100, 199]) {
      expect(await resolveHeader(store, ann, 0, ids[index])).toEqual({
        id: ids[index],
        atMs: 1000 + index,
        kind: "keep",
        line: { text: ids[index] },
      });
      expect(await entriesOf(store, ids[index])).toEqual(membersOf(index));
    }
  });

  it("the same id two times in one call applies in order", async () => {
    const store = await database();

    await startView(store);

    expect(
      await commitHistory(store, ann, 0, 1, { through: 1 }, [
        delta("c-1", 1000, ["e-a", "e-b"]),
        { ...delta("c-1", 2000, ["e-c"]), kind: "drop", line: null },
      ]),
    ).toBe(true);

    expect(await counts(store)).toEqual({ headers: 1, members: 3 });
    expect(await resolveHeader(store, ann, 0, "c-1")).toEqual({
      id: "c-1",
      atMs: 1000,
      kind: "drop",
      line: { text: "c-1" },
    });
    expect(await entriesOf(store, "c-1")).toEqual(["e-a", "e-b", "e-c"]);
  });

  it("new members continue after the stored ordinals", async () => {
    const store = await database();

    const ordinalsOf = async (id: string) =>
      (await memberPage(store, ann, 0, id, null, 10)).items.map(({ ordinal }) => ordinal);

    await startView(store);

    expect(
      await commitHistory(store, ann, 0, 1, { through: 1 }, [delta("c-1", 1000, ["e-a", "e-b"])]),
    ).toBe(true);
    expect(
      await commitHistory(store, ann, 0, 2, { through: 2 }, [
        delta("c-1", 2000, ["e-c", "e-d"]),
        delta("c-2", 2000, ["e-x", "e-y"]),
      ]),
    ).toBe(true);

    expect(await entriesOf(store, "c-1")).toEqual(["e-a", "e-b", "e-c", "e-d"]);
    expect(await ordinalsOf("c-1")).toEqual([0, 1, 2, 3]);
    expect(await entriesOf(store, "c-2")).toEqual(["e-x", "e-y"]);
    expect(await ordinalsOf("c-2")).toEqual([0, 1]);
  });

  it("the statement count does not depend on the number of deltas", async () => {
    const store = await database();
    let statements = 0;

    const counted: Store = {
      ...store,
      query: (sql, params) => {
        statements += 1;

        return store.query(sql, params);
      },
    };

    const commit = async (base: number, size: number) => {
      statements = 0;

      const deltas = Array.from({ length: size }, (_, index) =>
        delta(`c-${base}-${index}`, 1000, [`e-${base}-${index}`]),
      );

      expect(await commitHistory(counted, ann, 0, base, { through: base }, deltas)).toBe(true);

      return statements;
    };

    await startView(store);

    expect(await commit(1, 1)).toBe(7);
    expect(await commit(2, 200)).toBe(7);
  });

  it("reject oversized envelope", async () => {
    const store = await database();

    await startView(store);

    const wide = { text: "é".repeat(viewCapBytes / 2) };

    await expect(
      commitHistory(store, ann, 0, 1, wide, [delta("c-1", 1000, ["e-1"])]),
    ).rejects.toThrow(ViewTooLargeError);
    expect(await counts(store)).toEqual({ headers: 0, members: 0 });
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 1,
      value: { through: 0 },
    });
  });

  it("a sub-thread commit keeps its own view and prefixed archives out of the main browse", async () => {
    const store = await database();
    const scope = { settingName: "view:sub:s1", archivePrefix: "sub:s1:" };

    await startView(store);

    expect(
      await commitHistory(store, ann, 0, 0, { through: 3 }, [delta("c-1", 1000, ["e-1"])], scope),
    ).toBe(true);
    expect(await store.query("select id from history_archive")).toEqual([{ id: "sub:s1:c-1" }]);
    expect(await readSetting(store, ann, "view:sub:s1")).toEqual({
      version: 1,
      value: { through: 3 },
    });
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 1,
      value: { through: 0 },
    });
    expect(await browseHeaders(store, ann, 0, { limit: 5 })).toEqual({ items: [], more: false });
    expect((await browseHeaders(store, ann, 0, { limit: 5 }, "sub:s1:")).items).toEqual([
      { id: "c-1", atMs: 1000, kind: "keep", line: { text: "c-1" } },
    ]);
    expect((await resolveHeader(store, ann, 0, "c-1", "sub:s1:"))?.id).toBe("c-1");
    expect((await resolveHeader(store, ann, 0, "sub:s1:c-1"))?.id).toBe("sub:s1:c-1");
    expect((await memberPage(store, ann, 0, "c-1", null, 5, "sub:s1:")).items).toEqual([
      { ordinal: 0, entryId: "e-1" },
    ]);
  });

  it("clearViews deletes only the named settings", async () => {
    const store = await database();

    await startView(store);
    await writeSetting(store, { personId: ann, name: "view:sub:s1", base: 0, value: {} });

    await clearViews(store, ann, ["view:sub:s1", "view:ledger:sub:s1"]);

    expect(await readSetting(store, ann, "view:sub:s1")).toBeUndefined();
    expect(await readSetting(store, ann, "view:main")).toEqual({
      version: 1,
      value: { through: 0 },
    });
  });
});
