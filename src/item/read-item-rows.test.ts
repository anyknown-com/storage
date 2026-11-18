import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { appendRow } from "../thread/append-row";
import { applyChange } from "./apply-change";
import type { ItemChange } from "./item";
import { readItemRows } from "./read-item-rows";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const house = "00000000-0000-0000-0000-0000000000b1";
const piano = "00000000-0000-0000-0000-0000000000b2";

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

function change(personId: string, itemId: string, input: number | null): ItemChange {
  return {
    personId,
    rowId: crypto.randomUUID(),
    op: "add",
    by: "ai",
    input,
    fields: [],
    item: {
      id: itemId,
      parentId: null,
      goal: true,
      title: "Move house",
      doneDefinition: null,
      owner: "ai",
      state: "todo",
      priority: "normal",
      startDate: null,
      dueDate: null,
      expireDate: null,
      said: [],
      rank: "a0",
    },
  };
}

function say(query: Query, personId: string, text: string, itemId?: string) {
  return appendRow(query, {
    personId,
    id: crypto.randomUUID(),
    kind: "input",
    itemId,
    body: { text },
  });
}

describe("readItemRows", () => {
  it("returns the rows of the item and the inputs they name, each one time", async () => {
    const query = await database();

    await say(query, ann, "split the move");
    await applyChange(query, change(ann, house, 1));
    await applyChange(query, change(ann, piano, 1));
    await applyChange(query, { ...change(ann, house, 1), op: "set" });
    await say(query, ann, "unrelated");
    await say(query, ann, "assigned");
    await appendRow(query, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "assign",
      itemId: house,
      body: { input: 6, confidence: 0.9 },
    });
    await say(query, ann, "from the item page", house);

    const rows = await readItemRows(query, ann, house);

    expect(rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 1, kind: "input" },
      { seq: 2, kind: "outline" },
      { seq: 4, kind: "outline" },
      { seq: 6, kind: "input" },
      { seq: 7, kind: "assign" },
      { seq: 8, kind: "input" },
    ]);
  });

  it("returns the input a talk answer of the item names", async () => {
    const query = await database();

    await applyChange(query, change(ann, house, null));
    await say(query, ann, "no encryption yet");
    await appendRow(query, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "answer",
      itemId: house,
      body: { to: "question", target: crypto.randomUUID(), by: "talk", choice: null, input: 2 },
    });

    expect((await readItemRows(query, ann, house)).map(({ seq, kind }) => ({ seq, kind }))).toEqual(
      [
        { seq: 1, kind: "outline" },
        { seq: 2, kind: "input" },
        { seq: 3, kind: "answer" },
      ],
    );
  });

  it("returns the newest rows below before, up to the limit, oldest first", async () => {
    const query = await database();

    await applyChange(query, change(ann, house, null));
    for (let n = 0; n < 9; n++)
      await applyChange(query, { ...change(ann, house, null), op: "set" });

    expect((await readItemRows(query, ann, house, 8, 3)).map(({ seq }) => seq)).toEqual([5, 6, 7]);
    expect((await readItemRows(query, ann, house, undefined, 3)).map(({ seq }) => seq)).toEqual([
      8, 9, 10,
    ]);
    expect((await readItemRows(query, ann, house, 1)).map(({ seq }) => seq)).toEqual([]);
  });

  it("returns only the rows of the person", async () => {
    const query = await database();

    await say(query, ann, "split the move");
    await applyChange(query, change(ann, house, 1));
    await say(query, bob, "learn piano");
    await applyChange(query, change(bob, house, 1));

    const rows = await readItemRows(query, bob, house);

    expect(rows.map(({ personId, seq }) => ({ personId, seq }))).toEqual([
      { personId: bob, seq: 1 },
      { personId: bob, seq: 2 },
    ]);
  });
});
