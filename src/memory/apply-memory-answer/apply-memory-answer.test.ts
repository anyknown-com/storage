import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { markDeleting } from "../../person-plan/mark-deleting";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { applyMemory } from "../apply-memory/apply-memory";
import { ann, bus, busBoth, database, goal, note, prompt, run } from "../apply-memory/fixture";
import { columns, type StoredMemory } from "../memory";
import { openMemory } from "../seal-memory";
import { applyMemoryAnswer } from "./apply-memory-answer";

const added = "00000000-0000-0000-0000-0000000000a1";
const replaced = "00000000-0000-0000-0000-0000000000a2";

const input = {
  personId: ann,
  id: "00000000-0000-0000-0000-0000000000a3",
  kind: "input" as const,
  itemId: goal,
  body: { text: "對", question: "00000000-0000-0000-0000-0000000000a4", option: "yes" },
};

const row = { id: "00000000-0000-0000-0000-0000000000a5", runId: run };
const grant = { action: "set", memoryId: bus, rev: 3, read: "always" } as const;

const add = {
  action: "add",
  memory: note("73d9c846-2800-511e-87d0-86cd322a034e", { read: "always", source: "person" }),
} as const;

async function memories(store: Store): Promise<StoredMemory[]> {
  const rows = await store.query<StoredMemory>(
    `select ${columns} from memory where person_id = $1 order by id`,
    [ann],
  );

  return Promise.all(rows.map((stored) => openMemory(store, ann, stored)));
}

async function withMemory() {
  const store = await database();

  await applyMemory(
    store,
    {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(bus),
      files: [{ fileId: prompt, kind: "reference" }],
    },
    { id: added },
  );

  return store;
}

const replace = {
  action: "replace",
  memoryId: bus,
  rev: 3,
  memory: note(busBoth, { title: "306 和 307 都看", read: "always" }),
} as const;

async function applied(answering: ReturnType<typeof applyMemoryAnswer>) {
  const result = await answering;

  if (result === "deleting") throw new Error("refused while deleting");

  return result;
}

describe("applyMemoryAnswer", () => {
  it("stores 對 and the exact set-to-always grant in one statement", async () => {
    const store = await withMemory();
    let calls = 0;

    const counted: Query = <Row>(...args: Parameters<Query>) => {
      calls += 1;

      return store.query<Row>(...args);
    };

    const result = await applied(
      applyMemoryAnswer({ ...store, query: counted }, input, grant, row),
    );

    expect(calls).toBe(1);
    expect(result.input).toMatchObject({ ...input, seq: 4 });
    expect(result.stale).toBe(false);
    expect(result.write?.memory).toMatchObject({
      id: bus,
      title: "只看 307",
      read: "always",
      readBy: "person",
      source: "ai",
      agreed: true,
      alwaysSeq: 4,
      alwaysRev: 3,
      seq: 5,
    });
    expect(result.write?.row).toMatchObject({
      ...row,
      kind: "memory",
      seq: 5,
      itemId: goal,
      body: {
        action: "set",
        memoryId: bus,
        scope: { id: goal, title: "日常" },
        read: "always",
        by: "person",
        source: "ai",
        agreed: true,
        fields: ["read"],
      },
    });
    expect(await memories(store)).toEqual([result.write?.memory]);
    expect(await readRows(store, ann, 3)).toEqual([result.input, result.write?.row]);
    expect(await applyMemoryAnswer(store, input, grant, row)).toEqual(result);
  });

  it("stores only the answer when the proposed target was replaced", async () => {
    const store = await withMemory();

    await applyMemory(
      store,
      { action: "replace", personId: ann, by: "ai", replaces: bus, memory: note(busBoth) },
      { id: replaced },
    );
    const before = await memories(store);

    const result = await applied(applyMemoryAnswer(store, input, grant, row));

    expect(result).toMatchObject({ input: { ...input, seq: 5 }, write: null, stale: true });
    expect(await memories(store)).toEqual(before);
    expect(await readRows(store, ann, 4)).toEqual([result.input]);
  });

  it("does not apply a stale revision even when the target is still live", async () => {
    const store = await withMemory();

    const result = await applied(applyMemoryAnswer(store, input, { ...grant, rev: 2 }, row));

    expect(result).toMatchObject({ input: { ...input, seq: 4 }, write: null, stale: true });
    expect(await readRows(store, ann, 3)).toEqual([result.input]);
    expect((await memories(store))[0]).toMatchObject({ state: "live", read: "match", seq: 3 });
  });

  it("stores a second answer to an add proposal without adding another memory or row", async () => {
    const store = await database();
    const first = await applied(applyMemoryAnswer(store, input, add, row));
    const secondInput = { ...input, id: crypto.randomUUID() };

    const second = await applied(
      applyMemoryAnswer(store, secondInput, add, { id: crypto.randomUUID() }),
    );

    expect(first.write?.memory).toMatchObject({
      id: add.memory.id,
      source: "person",
      agreed: false,
      alwaysSeq: 3,
      alwaysRev: null,
    });
    expect(second).toMatchObject({ input: { ...secondInput, seq: 5 }, write: null, stale: false });
    expect(await memories(store)).toEqual([first.write?.memory]);
    expect(await readRows(store, ann, 2)).toEqual([first.input, first.write?.row, second.input]);
  });

  it("keeps the proposal's message as where an answered add came from", async () => {
    const store = await database();
    const result = await applied(applyMemoryAnswer(store, input, { ...add, fromSeq: 1 }, row));

    expect(result.write?.memory).toMatchObject({ fromSeq: 1, alwaysSeq: 3 });
  });

  it("replaces the target with its attachments and a new grant", async () => {
    const store = await withMemory();
    const result = await applied(applyMemoryAnswer(store, input, replace, row));

    expect(result.write?.row.body).toMatchObject({
      action: "replace",
      by: "person",
      replaces: { id: bus, title: "只看 307" },
    });
    expect(result.write?.memory).toMatchObject({
      title: "306 和 307 都看",
      replaces: bus,
      alwaysSeq: 4,
      alwaysRev: 3,
    });
    expect((await memories(store))[0]).toMatchObject({ state: "replaced", replacedBy: busBoth });
    expect(
      await store.query("select file_id from memory_file where memory_id = $1", [busBoth]),
    ).toEqual([{ file_id: prompt }]);
  });

  it("deletes the target at the approved revision", async () => {
    const store = await withMemory();

    const result = await applied(
      applyMemoryAnswer(store, input, { ...grant, action: "delete" }, row),
    );

    expect(result.write?.row.body).toMatchObject({ action: "delete", by: "person", read: "match" });
    expect(await memories(store)).toEqual([result.write?.memory]);
    expect(result.write?.memory).toMatchObject({ id: bus, state: "deleted", seq: 5 });
  });

  it("rolls back the answer and change when the memory row fails to insert", async () => {
    const store = await withMemory();
    const before = await memories(store);

    await store.query(`alter table thread add constraint no_grant check (id <> '${row.id}')`);

    await expect(applyMemoryAnswer(store, input, grant, row)).rejects.toThrow(/no_grant/);
    expect(await memories(store)).toEqual(before);
    expect(await readRows(store, ann, 3)).toEqual([]);
  });

  it("stores no answer and changes no memory while the person is marked deleting", async () => {
    const store = await withMemory();
    const before = await memories(store);

    await markDeleting(store, ann);

    expect(await applyMemoryAnswer(store, input, grant, row)).toBe("deleting");
    expect(await readRows(store, ann, 3)).toEqual([]);
    expect(await memories(store)).toEqual(before);
  });
});
