import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, onTestFinished } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { checkedStore } from "../thread/fixture";
import { applyChange } from "./apply-change";
import type { ItemChange } from "./item";
import { readItems } from "./read-items";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const day = 24 * 60 * 60 * 1000;

async function database(): Promise<Store> {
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

  onTestFinished(() => expectSealed(query, "item"));

  return checkedStore(query);
}

function idOf(n: number): string {
  return `00000000-0000-0000-0000-${n.toString().padStart(12, "0")}`;
}

async function put(
  store: Store,
  personId: string,
  n: number,
  item: Partial<ItemChange["item"]> = {},
): Promise<void> {
  await applyChange(store, {
    personId,
    rowId: crypto.randomUUID(),
    op: "add",
    by: "ai",
    input: null,
    fields: [],
    item: {
      id: idOf(n),
      parentId: null,
      goal: !item.parentId,
      title: `item ${n}`,
      doneDefinition: null,
      owner: "ai",
      state: "todo",
      priority: "normal",
      startDate: null,
      dueDate: null,
      expireDate: null,
      said: [],
      rank: "a0",
      ...item,
    },
  });
}

function closedAgo(store: Store, n: number, now: Date, days: number): Promise<unknown> {
  return store.query("update item set state_at = $2 where id = $1", [
    idOf(n),
    new Date(now.getTime() - days * day),
  ]);
}

describe("readItems", () => {
  it("keeps open items and items closed in the last 7 days", async () => {
    const store = await database();
    const now = new Date();

    await put(store, ann, 1);
    await put(store, ann, 2, { parentId: idOf(1), state: "done" });
    await put(store, ann, 3, { parentId: idOf(1), state: "dropped", rank: "a1" });
    await closedAgo(store, 2, now, 8);
    await closedAgo(store, 3, now, 6);

    expect((await readItems(store, ann, now)).map((item) => item.id)).toEqual([idOf(1), idOf(3)]);
  });

  it("keeps an old closed ancestor of a shown item", async () => {
    const store = await database();
    const now = new Date();

    await put(store, ann, 1, { state: "done" });
    await put(store, ann, 2, { parentId: idOf(1), state: "done" });
    await put(store, ann, 3, { parentId: idOf(2) });
    await put(store, ann, 4, { state: "done", rank: "a1" });
    for (const n of [1, 2, 4]) await closedAgo(store, n, now, 30);

    expect((await readItems(store, ann, now)).map((item) => item.id)).toEqual([
      idOf(1),
      idOf(2),
      idOf(3),
    ]);
  });

  it("counts the AI-owned descendants that are not dropped, at any depth", async () => {
    const store = await database();

    await put(store, ann, 1);
    await put(store, ann, 2, { parentId: idOf(1), rank: "a0" });
    await put(store, ann, 3, { parentId: idOf(1), rank: "a1", state: "done" });
    await put(store, ann, 4, { parentId: idOf(1), rank: "a2", owner: "person" });
    await put(store, ann, 5, { parentId: idOf(1), rank: "a3", state: "dropped" });
    await put(store, ann, 6, { parentId: idOf(2), rank: "a0", state: "done" });
    await put(store, ann, 7, { parentId: idOf(2), rank: "a1", owner: "person", state: "done" });
    await put(store, ann, 8, { parentId: idOf(6) });

    const counts = (await readItems(store, ann)).map(({ id, done, total }) => ({
      id,
      done,
      total,
    }));

    expect(counts).toEqual([
      { id: idOf(1), done: 2, total: 4 },
      { id: idOf(2), done: 1, total: 2 },
      { id: idOf(6), done: 0, total: 1 },
      { id: idOf(8), done: 0, total: 0 },
      { id: idOf(7), done: 0, total: 0 },
      { id: idOf(3), done: 0, total: 0 },
      { id: idOf(4), done: 0, total: 0 },
      { id: idOf(5), done: 0, total: 0 },
    ]);
  });

  it("returns the stored fields of each item", async () => {
    const store = await database();

    await put(store, ann, 1, { title: "Move house", dueDate: "2026-12-01", said: ["dueDate"] });

    const [item] = await readItems(store, ann);

    expect(item).toMatchObject({
      personId: ann,
      id: idOf(1),
      parentId: null,
      goal: true,
      title: "Move house",
      dueDate: "2026-12-01",
      said: ["dueDate"],
      seq: 1,
      done: 0,
      total: 0,
    });
    expect(item.stateAt).toBeInstanceOf(Date);
  });

  it("keeps the items of each person apart", async () => {
    const store = await database();

    await put(store, ann, 1, { title: "Move house" });
    await put(store, bob, 1, { title: "Learn piano" });
    await put(store, bob, 2, { parentId: idOf(1) });

    expect(await readItems(store, ann)).toMatchObject([
      { personId: ann, id: idOf(1), title: "Move house", done: 0, total: 0 },
    ]);
    expect((await readItems(store, bob)).map(({ personId, id }) => ({ personId, id }))).toEqual([
      { personId: bob, id: idOf(1) },
      { personId: bob, id: idOf(2) },
    ]);
  });

  it("puts a parent before its children and siblings in byte order of rank", async () => {
    const store = await database();

    await put(store, ann, 1, { rank: "a0" });
    await put(store, ann, 2, { parentId: idOf(1), rank: "a0" });
    await put(store, ann, 3, { rank: "Zz" });
    await put(store, ann, 4, { parentId: idOf(3), rank: "a1" });
    await put(store, ann, 5, { parentId: idOf(3), rank: "B0" });
    await put(store, ann, 6, { parentId: idOf(5), rank: "a0" });

    expect((await readItems(store, ann)).map((item) => item.id)).toEqual([
      idOf(3),
      idOf(5),
      idOf(6),
      idOf(4),
      idOf(1),
      idOf(2),
    ]);
  });

  it("returns nothing for an empty outline", async () => {
    const store = await database();

    expect(await readItems(store, ann)).toEqual([]);
  });
});
