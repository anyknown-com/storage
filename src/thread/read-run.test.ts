import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { readRun } from "./read-run";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const run = "00000000-0000-0000-0000-0000000000c1";
const other = "00000000-0000-0000-0000-0000000000c2";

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

  return store;
}

describe("readRun", () => {
  it("finds the row of the run behind 300 newer rows of other runs, with limit 1", async () => {
    const store = await database();

    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "response",
      runId: run,
      body: { n: 0 },
    });
    for (let n = 1; n <= 300; n++)
      await appendRow(store, {
        personId: ann,
        id: crypto.randomUUID(),
        kind: "response",
        runId: other,
        body: { n },
      });

    const rows = await readRun(store, ann, run, ["response"], 1000, 1);

    expect(rows.map(({ seq, runId, body }) => ({ seq, runId, body }))).toEqual([
      { seq: 1, runId: run, body: { n: 0 } },
    ]);
  });

  it("returns the newest rows of the run and kinds below the seq, in seq order", async () => {
    const store = await database();

    for (const kind of ["input", "response", "result", "response", "response"] as const)
      await appendRow(store, {
        personId: ann,
        id: crypto.randomUUID(),
        kind,
        runId: run,
        body: {},
      });
    await appendRow(store, {
      personId: bob,
      id: crypto.randomUUID(),
      kind: "response",
      runId: run,
      body: {},
    });

    const rows = await readRun(store, ann, run, ["response", "result"], 5, 2);

    expect(rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 3, kind: "result" },
      { seq: 4, kind: "response" },
    ]);
  });
});
