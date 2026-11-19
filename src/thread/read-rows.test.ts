import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { readRows } from "./read-rows";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";

async function database(): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  const store = await checkedStore(query);

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);
  for (const text of ["one", "two", "three", "four"])
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text },
    });
  await appendRow(store, { personId: bob, id: crypto.randomUUID(), kind: "input", body: {} });

  return store;
}

describe("readRows", () => {
  it("returns only the rows of the person after the cursor, in seq order", async () => {
    const store = await database();

    const rows = await readRows(store, ann, 2);

    expect(rows.map(({ seq, body }) => ({ seq, body }))).toEqual([
      { seq: 3, body: { text: "three" } },
      { seq: 4, body: { text: "four" } },
    ]);
  });

  it("stops at the limit", async () => {
    const store = await database();

    expect((await readRows(store, ann, 1, 2)).map(({ seq }) => seq)).toEqual([2, 3]);
  });

  it("returns nothing after the last row", async () => {
    const store = await database();

    expect(await readRows(store, ann, 4)).toEqual([]);
  });

  it("returns only the rows not of the excepted kinds after a nonzero cursor", async () => {
    const store = await database();

    for (const kind of ["fire", "response", "fire", "fire", "outline"] as const)
      await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind, body: {} });

    const rows = await readRows(store, ann, 2, undefined, ["fire"]);

    expect(rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 3, kind: "input" },
      { seq: 4, kind: "input" },
      { seq: 6, kind: "response" },
      { seq: 9, kind: "outline" },
    ]);
  });
});
