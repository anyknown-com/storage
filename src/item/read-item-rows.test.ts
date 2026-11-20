import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, onTestFinished } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { isToken, type Json } from "../seal";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { appendRow } from "../thread/append-row";
import { checkedStore } from "../thread/fixture";
import { applyChange } from "./apply-change";
import type { ItemChange } from "./item";
import { readItemRows } from "./read-item-rows";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const house = "00000000-0000-0000-0000-0000000000b1";
const piano = "00000000-0000-0000-0000-0000000000b2";

async function database(selected?: unknown[]): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) => {
    const rows = (await db.query<Row>(sql, params)).rows;

    if (sql.includes("chunks")) selected?.push(...rows);

    return rows;
  };

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  onTestFinished(() => expectSealed(query, "item"));

  return checkedStore(query);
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

function say(store: Store, personId: string, text: string, itemId?: string) {
  return appendRow(store, {
    personId,
    id: crypto.randomUUID(),
    kind: "input",
    itemId,
    body: { text },
  });
}

const holdsAToken = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(holdsAToken)
    : typeof value === "object" && value !== null
      ? Object.entries(value).some(([key, child]) => key !== "~" && holdsAToken(child))
      : isToken(value as Json);

describe("readItemRows", () => {
  it("returns the rows of the item and the inputs they name, each one time", async () => {
    const store = await database();

    await say(store, ann, "split the move");
    await applyChange(store, change(ann, house, 1));
    await applyChange(store, change(ann, piano, 1));
    await applyChange(store, { ...change(ann, house, 1), op: "set" });
    await say(store, ann, "unrelated");
    await say(store, ann, "assigned");
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "assign",
      itemId: house,
      body: { input: 6, confidence: 0.9 },
    });
    await say(store, ann, "from the item page", house);

    const rows = await readItemRows(store, ann, house);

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
    const store = await database();

    await applyChange(store, change(ann, house, null));
    await say(store, ann, "no encryption yet");
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "answer",
      itemId: house,
      body: { to: "question", target: crypto.randomUUID(), by: "talk", choice: null, input: 2 },
    });

    expect((await readItemRows(store, ann, house)).map(({ seq, kind }) => ({ seq, kind }))).toEqual(
      [
        { seq: 1, kind: "outline" },
        { seq: 2, kind: "input" },
        { seq: 3, kind: "answer" },
      ],
    );
  });

  it("returns the newest rows below before, up to the limit, oldest first", async () => {
    const store = await database();

    await applyChange(store, change(ann, house, null));
    for (let n = 0; n < 9; n++)
      await applyChange(store, { ...change(ann, house, null), op: "set" });

    expect((await readItemRows(store, ann, house, 8, 3)).map(({ seq }) => seq)).toEqual([5, 6, 7]);
    expect((await readItemRows(store, ann, house, undefined, 3)).map(({ seq }) => seq)).toEqual([
      8, 9, 10,
    ]);
    expect((await readItemRows(store, ann, house, 1)).map(({ seq }) => seq)).toEqual([]);
  });

  it("returns only the rows of the person", async () => {
    const store = await database();

    await say(store, ann, "split the move");
    await applyChange(store, change(ann, house, 1));
    await say(store, bob, "learn piano");
    await applyChange(store, change(bob, house, 1));

    const rows = await readItemRows(store, bob, house);

    expect(rows.map(({ personId, seq }) => ({ personId, seq }))).toEqual([
      { personId: bob, seq: 1 },
      { personId: bob, seq: 2 },
    ]);
  });

  it("sends a text of more than one chunk as its count", async () => {
    const selected: unknown[] = [];
    const store = await database(selected);

    await applyChange(store, change(ann, house, null));
    await say(store, ann, "寫長一點", house);
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "response",
      itemId: house,
      body: { text: "word ".repeat(200_000), upTo: 1 },
    });

    const rows = await readItemRows(store, ann, house);
    const stored = selected.find((row) => (row as { seq: number }).seq === 3) as { body: object };

    expect(stored.body).toEqual({ upTo: 1, chunks: { text: 4 } });
    expect(holdsAToken(stored.body)).toBe(false);
    expect(rows.slice(1).map(({ body }) => body)).toEqual([
      { text: "寫長一點" },
      { upTo: 1, chunks: { text: 4 } },
    ]);
  });
});
