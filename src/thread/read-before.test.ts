import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { appendRow } from "./append-row";
import { readBefore } from "./read-before";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";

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
  for (let n = 1; n <= 10; n++)
    await appendRow(query, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { n },
    });
  await appendRow(query, { personId: bob, id: crypto.randomUUID(), kind: "input", body: {} });

  return query;
}

describe("readBefore", () => {
  it("returns the newest rows below the seq up to the limit, in seq order", async () => {
    const query = await database();

    const rows = await readBefore(query, ann, 8, 3);

    expect(rows.map(({ seq, body }) => ({ seq, body }))).toEqual([
      { seq: 5, body: { n: 5 } },
      { seq: 6, body: { n: 6 } },
      { seq: 7, body: { n: 7 } },
    ]);
  });

  it("returns all rows below the seq when there are fewer than the limit", async () => {
    const query = await database();

    expect((await readBefore(query, ann, 3, 10)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("returns nothing below the first seq", async () => {
    const query = await database();

    expect(await readBefore(query, ann, 1, 10)).toEqual([]);
  });

  it("returns only the rows of the person", async () => {
    const query = await database();

    const rows = await readBefore(query, bob, 100, 10);

    expect(rows.map(({ personId, seq }) => ({ personId, seq }))).toEqual([
      { personId: bob, seq: 1 },
    ]);
  });

  it("counts and returns only the rows not of the excepted kinds", async () => {
    const query = await database();

    for (let n = 0; n < 5; n++)
      await appendRow(query, { personId: ann, id: crypto.randomUUID(), kind: "fire", body: {} });

    const rows = await readBefore(query, ann, 16, 3, ["fire"]);

    expect(rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 8, kind: "input" },
      { seq: 9, kind: "input" },
      { seq: 10, kind: "input" },
    ]);
  });
});
