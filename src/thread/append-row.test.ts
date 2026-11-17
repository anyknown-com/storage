import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { appendRow } from "./append-row";
import { readRows } from "./read-rows";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const first = "00000000-0000-0000-0000-0000000000a1";
const second = "00000000-0000-0000-0000-0000000000a2";
const third = "00000000-0000-0000-0000-0000000000a3";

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

function input(personId: string, id: string, text = "hi") {
  return { personId, id, kind: "input" as const, body: { text } };
}

async function anotherWriterCommitsFirst(query: Query) {
  const { seq } = await appendRow(query, input(ann, crypto.randomUUID()));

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
    if (left > 0 && sql.startsWith("insert into thread")) {
      left -= 1;
      await anotherWriterCommitsFirst(query);
    }

    return query<Row>(sql, params);
  };
}

describe("appendRow", () => {
  it("stores rows in append order with seq 1, 2, 3", async () => {
    const query = await database();

    await appendRow(query, input(ann, first, "one"));
    await appendRow(query, {
      personId: ann,
      id: second,
      kind: "response",
      runId: third,
      model: "fake",
      body: { text: "two" },
    });
    const row = await appendRow(query, input(ann, third, "three"));

    expect(row).toMatchObject({ personId: ann, seq: 3, id: third, kind: "input", itemId: null });
    expect(row.createdAt).toBeInstanceOf(Date);
    expect(
      (await readRows(query, ann, 0)).map(({ seq, kind, runId, model, body }) => ({
        seq,
        kind,
        runId,
        model,
        body,
      })),
    ).toEqual([
      { seq: 1, kind: "input", runId: null, model: null, body: { text: "one" } },
      { seq: 2, kind: "response", runId: third, model: "fake", body: { text: "two" } },
      { seq: 3, kind: "input", runId: null, model: null, body: { text: "three" } },
    ]);
  });

  it("returns the stored row and adds nothing when the id exists", async () => {
    const query = await database();

    const stored = await appendRow(query, input(ann, first, "one"));

    await appendRow(query, input(ann, second));
    const again = await appendRow(query, input(ann, first, "resent"));

    expect(again).toEqual(stored);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("counts seq per person", async () => {
    const query = await database();

    await appendRow(query, input(ann, first));
    await appendRow(query, input(ann, second));
    const row = await appendRow(query, input(bob, first));

    expect(row.seq).toBe(1);
    expect((await readRows(query, bob, 0)).map(({ id }) => id)).toEqual([first]);
  });

  it("retries once when another writer takes the same seq", async () => {
    const query = await database();

    const row = await appendRow(racing(query, 1), input(ann, first));

    expect(row.seq).toBe(2);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("fails the caller when the retry also loses", async () => {
    const query = await database();

    await expect(appendRow(racing(query, 2), input(ann, first))).rejects.toThrow(/thread_pkey/);
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).not.toContain(first);
  });
});
