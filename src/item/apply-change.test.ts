import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { appendRow } from "../thread/append-row";
import { readRows } from "../thread/read-rows";
import { applyChange } from "./apply-change";
import { columns, type Item, type ItemChange } from "./item";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const goal = "00000000-0000-0000-0000-0000000000b1";
const task = "00000000-0000-0000-0000-0000000000b2";
const first = "00000000-0000-0000-0000-0000000000a1";
const second = "00000000-0000-0000-0000-0000000000a2";

async function database(): Promise<Query> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return query;
}

function add(personId: string, rowId: string, item: Partial<ItemChange["item"]> = {}): ItemChange {
  return {
    personId,
    rowId,
    op: "add",
    by: "ai",
    input: null,
    fields: [],
    item: {
      id: goal,
      parentId: null,
      goal: true,
      title: "Move house",
      doneDefinition: null,
      owner: "ai",
      state: "todo",
      priority: "normal",
      startDate: null,
      dueDate: "2026-12-01",
      expireDate: null,
      said: [],
      rank: "a0",
      ...item,
    },
  };
}

function items(query: Query, personId: string): Promise<Item[]> {
  return query<Item>(`select ${columns} from item where person_id = $1 order by seq`, [personId]);
}

async function anotherWriterCommitsFirst(query: Query) {
  const stored = await appendRow(query, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "input",
    body: { text: "hi" },
  });

  if (stored === "deleting") throw new Error("refused while deleting");

  const { seq } = stored;

  await query("insert into thread (person_id, seq, id, kind, body) values ($1, $2, $3, $4, $5)", [
    ann,
    seq,
    crypto.randomUUID(),
    "input",
    {},
  ]);
}

function racing(query: Query, losses: number): Query {
  let left = losses;

  return async <Row>(sql: string, params?: unknown[]) => {
    if (left > 0 && sql.startsWith("with next")) {
      left -= 1;

      await anotherWriterCommitsFirst(query);
    }

    return query<Row>(sql, params);
  };
}

describe("applyChange", () => {
  it("stores a new item with the seq of its outline row", async () => {
    const query = await database();

    await appendRow(query, { personId: ann, id: second, kind: "input", body: { text: "hi" } });

    const { row, item } = await applyChange(query, {
      ...add(ann, first),
      runId: second,
      model: "fake",
      input: 1,
      fields: ["title"],
    });

    expect(row).toMatchObject({
      personId: ann,
      seq: 2,
      id: first,
      kind: "outline",
      itemId: goal,
      runId: second,
      model: "fake",
      body: { op: "add", by: "ai", input: 1, fields: ["title"] },
    });
    expect(item).toMatchObject({ personId: ann, id: goal, title: "Move house", seq: 2 });
    expect(item.stateAt).toBeInstanceOf(Date);
    expect(item.createdAt).toEqual(item.stateAt);
    expect(await items(query, ann)).toEqual([item]);
  });

  it("writes the stored item into the body", async () => {
    const query = await database();

    await applyChange(query, add(ann, first, { said: ["dueDate"] }));

    const { row } = await applyChange(query, {
      ...add(ann, second, { state: "done", startDate: "2026-11-20T09:30" }),
      op: "set",
    });

    const [{ personId, seq, stateAt, createdAt, ...stored }] = await items(query, ann);

    expect(seq).toBe(row.seq);
    expect(personId).toBe(ann);
    expect(row.body).toMatchObject({ item: stored });
    const body = row.body as { item: Record<"stateAt" | "createdAt", string> };

    expect(new Date(body.item.stateAt)).toEqual(stateAt);
    expect(new Date(body.item.createdAt)).toEqual(createdAt);
  });

  it("writes the proof into the body only when the change has one", async () => {
    const query = await database();

    const { row: plain } = await applyChange(query, add(ann, first));

    const { row: proved } = await applyChange(query, {
      ...add(ann, second, { state: "done" }),
      op: "set",
      proof: "All four tests pass.",
    });

    expect(plain.body).not.toHaveProperty("proof");
    expect(proved.body).toMatchObject({ op: "set", proof: "All four tests pass." });
  });

  it("stores the origin of the change and gives it to a child the ai adds under it", async () => {
    const query = await database();
    const origin = { signal: "00000000-0000-0000-0000-0000000000c1" };

    await applyChange(query, add(ann, first, { origin }));

    const { row, item } = await applyChange(
      query,
      add(ann, second, { id: task, goal: false, parentId: goal }),
    );

    expect(item.origin).toEqual(origin);
    expect(row.body).toMatchObject({ item: { origin } });
  });

  it("keeps the origin on an ai set and clears it on a person set of that item only", async () => {
    const query = await database();
    const origin = { signal: "00000000-0000-0000-0000-0000000000c1" };

    await applyChange(query, add(ann, first, { origin }));
    await applyChange(query, add(ann, second, { id: task, goal: false, parentId: goal }));

    const kept = await applyChange(query, {
      ...add(ann, crypto.randomUUID(), { title: "Move flat" }),
      op: "set",
    });

    const taken = await applyChange(query, {
      ...add(ann, crypto.randomUUID(), { title: "Move home", origin }),
      op: "set",
      by: "person",
      fields: ["title"],
    });

    expect(kept.item.origin).toEqual(origin);
    expect(taken.item.origin).toBeNull();
    expect(taken.row.body).toMatchObject({ item: { origin: null } });
    expect((await items(query, ann)).map((each) => ({ id: each.id, origin: each.origin }))).toEqual(
      [
        { id: task, origin },
        { id: goal, origin: null },
      ],
    );
  });

  it("keeps the origin on a person move, which only approves a move the ai asked for", async () => {
    const query = await database();
    const origin = { signal: "00000000-0000-0000-0000-0000000000c1" };

    await applyChange(query, add(ann, first, { origin }));

    const moved = await applyChange(query, {
      ...add(ann, second, { rank: "b" }),
      op: "move",
      by: "person",
      fields: ["rank"],
    });

    expect(moved.item.origin).toEqual(origin);
  });

  it("updates the item with a second outline row and its seq", async () => {
    const query = await database();

    const added = await applyChange(query, add(ann, first));

    const { row, item } = await applyChange(query, {
      ...add(ann, second, { title: "Move flat", priority: "high", dueDate: null, rank: "a1" }),
      op: "set",
      by: "person",
      fields: ["title", "priority", "dueDate"],
    });

    expect(row).toMatchObject({ seq: 2, kind: "outline", itemId: goal, body: { op: "set" } });
    expect(item).toMatchObject({
      title: "Move flat",
      priority: "high",
      dueDate: null,
      rank: "a1",
      seq: 2,
    });
    expect(item.createdAt).toEqual(added.item.createdAt);
    expect(await items(query, ann)).toEqual([item]);
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([first, second]);
  });

  it("keeps stateAt when the state stays and moves it when the state changes", async () => {
    const query = await database();

    const added = await applyChange(query, add(ann, first));

    await new Promise((resolve) => setTimeout(resolve, 5));
    const renamed = await applyChange(query, add(ann, second, { title: "Move flat" }));

    await new Promise((resolve) => setTimeout(resolve, 5));
    const done = await applyChange(query, add(ann, crypto.randomUUID(), { state: "done" }));

    expect(renamed.item.stateAt).toEqual(added.item.stateAt);
    expect(done.item.stateAt.getTime()).toBeGreaterThan(added.item.stateAt.getTime());
    expect(done.item.createdAt).toEqual(added.item.createdAt);
  });

  it("returns the stored pair and stores nothing when the row id exists", async () => {
    const query = await database();

    const stored = await applyChange(query, add(ann, first));
    const again = await applyChange(query, add(ann, first, { title: "Resent" }));

    expect(again).toEqual(stored);
    expect(await items(query, ann)).toEqual([stored.item]);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1]);
  });

  it("keeps the items of each person apart", async () => {
    const query = await database();

    await applyChange(query, add(ann, first));
    await applyChange(query, add(ann, second, { id: task, goal: false, parentId: goal }));
    const { row, item } = await applyChange(query, add(bob, first, { title: "Learn piano" }));

    expect(row.seq).toBe(1);
    expect(item).toMatchObject({ personId: bob, id: goal, seq: 1 });
    expect((await items(query, bob)).map(({ title }) => title)).toEqual(["Learn piano"]);
    expect((await items(query, ann)).map(({ id }) => id)).toEqual([goal, task]);
  });

  it("refuses a parent of another person", async () => {
    const query = await database();

    await applyChange(query, add(bob, first));

    await expect(
      applyChange(query, add(ann, second, { id: task, goal: false, parentId: goal })),
    ).rejects.toThrow(/foreign key/);
    expect(await items(query, ann)).toEqual([]);
    expect(await readRows(query, ann, 0)).toEqual([]);
  });

  it("retries once when another writer takes the same seq", async () => {
    const query = await database();

    const { row, item } = await applyChange(racing(query, 1), add(ann, first));

    expect(row.seq).toBe(2);
    expect(item.seq).toBe(2);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("fails the caller when the retry also loses", async () => {
    const query = await database();

    await expect(applyChange(racing(query, 2), add(ann, first))).rejects.toThrow(/thread_pkey/);
    expect(await items(query, ann)).toEqual([]);
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).not.toContain(first);
  });
});
