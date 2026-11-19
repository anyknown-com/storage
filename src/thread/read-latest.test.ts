import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { readLatest } from "./read-latest";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const cat = "00000000-0000-0000-0000-000000000003";

async function database(): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  const store = await checkedStore(query);

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2), ($3, $4), ($5, $6)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
    cat,
    "cat@example.com",
  ]);
  for (const text of ["one", "two", "three", "four", "five"])
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text },
    });
  await appendRow(store, { personId: bob, id: crypto.randomUUID(), kind: "input", body: {} });

  return store;
}

describe("readLatest", () => {
  it("returns the newest rows up to the limit, in seq order", async () => {
    const store = await database();

    const rows = await readLatest(store, ann, 3);

    expect(rows.map(({ seq, body }) => ({ seq, body }))).toEqual([
      { seq: 3, body: { text: "three" } },
      { seq: 4, body: { text: "four" } },
      { seq: 5, body: { text: "five" } },
    ]);
  });

  it("returns all rows when there are fewer than the limit", async () => {
    const store = await database();

    expect((await readLatest(store, ann, 10)).map(({ seq }) => seq)).toEqual([1, 2, 3, 4, 5]);
  });

  it("returns only the rows of the person", async () => {
    const store = await database();

    const rows = await readLatest(store, bob, 10);

    expect(rows.map(({ personId, seq }) => ({ personId, seq }))).toEqual([
      { personId: bob, seq: 1 },
    ]);
  });

  it("counts and returns only the rows of the given kinds", async () => {
    const store = await database();

    await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind: "response", body: {} });
    for (let n = 0; n < 60; n++)
      await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind: "outline", body: {} });

    const rows = await readLatest(store, ann, 3, ["input", "response"]);

    expect(rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 4, kind: "input" },
      { seq: 5, kind: "input" },
      { seq: 6, kind: "response" },
    ]);
  });

  it("counts and returns only the rows not of the excepted kinds", async () => {
    const store = await database();

    for (let n = 0; n < 100; n++) {
      await appendRow(store, {
        personId: ann,
        id: crypto.randomUUID(),
        kind: "response",
        body: {},
      });
      await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind: "fire", body: {} });
    }

    const rows = await readLatest(store, ann, 100, undefined, ["fire"]);

    expect(rows).toHaveLength(100);
    expect(rows.filter(({ kind }) => kind === "fire")).toEqual([]);
    expect(rows.map(({ seq }) => seq)).toEqual(Array.from({ length: 100 }, (_, n) => 6 + 2 * n));
  });

  it("returns nothing for an empty thread", async () => {
    const store = await database();

    expect(await readLatest(store, cat, 3)).toEqual([]);
  });
});
