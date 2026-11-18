import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { appendRow } from "./append-row";
import { readRow } from "./read-row";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const question = "00000000-0000-0000-0000-0000000000a1";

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

describe("readRow", () => {
  it("returns the row of the person with the id, or null", async () => {
    const query = await database();

    const stored = await appendRow(query, {
      personId: ann,
      id: question,
      kind: "question",
      body: { title: "Which table?" },
    });

    expect(await readRow(query, ann, question)).toEqual(stored);
    expect(await readRow(query, bob, question)).toBeNull();
    expect(await readRow(query, ann, crypto.randomUUID())).toBeNull();
  });
});
