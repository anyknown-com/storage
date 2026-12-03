import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, onTestFinished } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Json } from "../seal";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { browseHeaders, memberPage, resolveHeader } from "./read-history";
import type { Header } from "./types";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";

async function database(statements: string[] = []): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) => {
    statements.push(sql);

    return (await db.query<Row>(sql, params)).rows;
  };

  const store = await testStore(query);

  onTestFinished(() => expectSealed(query, "history_archive"));

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return store;
}

async function archive(store: Store, id: string, atMs: number, line: Json = { text: id }) {
  const sealed = line === null ? null : JSON.stringify(await store.vault.seal(ann, line));

  await store.query(
    "insert into history_archive (person_id, epoch, id, at_ms, kind, line) values ($1, 0, $2, $3, 'keep', $4)",
    [ann, id, atMs, sealed],
  );
}

async function member(store: Store, id: string, ordinal: number) {
  await store.query(
    "insert into history_member (person_id, epoch, id, ordinal, entry_id) values ($1, 0, $2, $3, $4)",
    [ann, id, ordinal, `entry-${ordinal}`],
  );
}

const idsOf = (headers: Header[]) => headers.map(({ id }) => id);

describe("history reads", () => {
  it("tied dates paginate once", async () => {
    const store = await database();

    await archive(store, "c-b", 1000);
    await archive(store, "c-a", 1000);
    await archive(store, "c-c", 1000);
    await archive(store, "c-new", 2000);
    await archive(store, "c-old", 500);

    const seen: string[] = [];
    let page = await browseHeaders(store, ann, 0, { limit: 2 });

    seen.push(...idsOf(page.items));

    while (page.more) {
      const last = page.items.at(-1)!;

      page = await browseHeaders(store, ann, 0, { before: last, limit: 2 });
      seen.push(...idsOf(page.items));
    }

    expect(seen).toEqual(["c-new", "c-c", "c-b", "c-a", "c-old"]);

    const day = await browseHeaders(store, ann, 0, {
      date: { fromMs: 1000, toMs: 2000 },
      limit: 3,
    });

    expect(day).toEqual({
      items: ["c-c", "c-b", "c-a"].map((id) => ({
        id,
        atMs: 1000,
        kind: "keep",
        line: { text: id },
      })),
      more: false,
    });
    await expect(
      browseHeaders(store, ann, 0, { date: { fromMs: 2000, toMs: 1000 }, limit: 3 }),
    ).rejects.toThrow(RangeError);
  });

  it("browse skips a header without a line, and resolve still finds it", async () => {
    const store = await database();

    await archive(store, "c-a", 1000);
    await archive(store, "noise-1", 2000, null);
    await archive(store, "c-b", 3000);

    expect(await browseHeaders(store, ann, 0, { limit: 2 })).toEqual({
      items: [
        { id: "c-b", atMs: 3000, kind: "keep", line: { text: "c-b" } },
        { id: "c-a", atMs: 1000, kind: "keep", line: { text: "c-a" } },
      ],
      more: false,
    });
    expect(await resolveHeader(store, ann, 0, "noise-1")).toEqual({
      id: "noise-1",
      atMs: 2000,
      kind: "keep",
      line: null,
    });
  });

  it("late member does not move header", async () => {
    const store = await database();

    await archive(store, "c-first", 1000);
    await member(store, "c-first", 2);
    await member(store, "c-first", 10);
    await archive(store, "c-second", 2000);
    await member(store, "c-first", 11);

    expect(idsOf((await browseHeaders(store, ann, 0, { limit: 5 })).items)).toEqual([
      "c-second",
      "c-first",
    ]);
    expect((await resolveHeader(store, ann, 0, "c-first"))?.atMs).toBe(1000);
    expect(await memberPage(store, ann, 0, "c-first", null, 2)).toEqual({
      items: [
        { ordinal: 10, entryId: "entry-10" },
        { ordinal: 11, entryId: "entry-11" },
      ],
      more: true,
    });
    expect(await memberPage(store, ann, 0, "c-first", 10, 2)).toEqual({
      items: [{ ordinal: 2, entryId: "entry-2" }],
      more: false,
    });
  });

  it("exact, ambiguous and wildcard prefix", async () => {
    const store = await database();

    for (const id of ["c-ab", "c-abc", "c-x_y", "noise-1", "ep-1"]) await archive(store, id, 1000);

    const resolved = async (id: string) => (await resolveHeader(store, ann, 0, id))?.id ?? null;

    expect(await resolved("c-ab")).toBe("c-ab");
    expect(await resolved("c-a")).toBeNull();
    expect(await resolved("c-x_")).toBe("c-x_y");
    expect(await resolved("noise-")).toBe("noise-1");
    expect(await resolved("ep-")).toBeNull();
    expect(await resolved("c-%")).toBeNull();
    expect(await resolved("c-_b")).toBeNull();
    expect(await resolved("c-x%")).toBeNull();
  });

  it("wrong person/epoch", async () => {
    const store = await database();

    await archive(store, "c-a", 1000);
    await member(store, "c-a", 1);

    expect(await browseHeaders(store, bob, 0, { limit: 5 })).toEqual({ items: [], more: false });
    expect(await resolveHeader(store, bob, 0, "c-a")).toBeNull();
    expect(await memberPage(store, bob, 0, "c-a", null, 5)).toEqual({ items: [], more: false });
    expect(await resolveHeader(store, ann, 1, "c-a")).toBeNull();

    await store.query("update person set purge_epoch = 1 where id = $1", [ann]);

    expect(await browseHeaders(store, ann, 0, { limit: 5 })).toEqual({ items: [], more: false });
    expect(await resolveHeader(store, ann, 0, "c-a")).toBeNull();
    expect(await memberPage(store, ann, 0, "c-a", null, 5)).toEqual({ items: [], more: false });
  });

  it("browse never queries members", async () => {
    const statements: string[] = [];
    const store = await database(statements);

    await archive(store, "c-a", 1000);
    await member(store, "c-a", 1);
    statements.length = 0;

    expect(idsOf((await browseHeaders(store, ann, 0, { limit: 5 })).items)).toEqual(["c-a"]);
    expect(statements.filter((sql) => sql.includes("history_member"))).toEqual([]);
  });
});
