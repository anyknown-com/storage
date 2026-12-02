import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { createPurgeJob } from "../purge/job/create-purge-job";
import { empty } from "../purge/job/fixture";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { readSeqs } from "./read-seqs";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const app = "00000000-0000-0000-0000-0000000000a1";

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
  for (let n = 1; n <= 10; n++)
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { n },
    });
  await appendRow(store, { personId: bob, id: crypto.randomUUID(), kind: "input", body: {} });

  return store;
}

describe("readSeqs", () => {
  it("returns only the rows of the asked seqs, in seq order", async () => {
    const store = await database();

    const rows = await readSeqs(store, ann, [9, 2, 5]);

    expect(rows.map(({ seq, body }) => ({ seq, body }))).toEqual([
      { seq: 2, body: { n: 2 } },
      { seq: 5, body: { n: 5 } },
      { seq: 9, body: { n: 9 } },
    ]);
  });

  it("returns only the rows of the person", async () => {
    const store = await database();

    const rows = await readSeqs(store, bob, [1, 2]);

    expect(rows.map(({ personId, seq }) => ({ personId, seq }))).toEqual([
      { personId: bob, seq: 1 },
    ]);
  });

  it("returns nothing for seqs that are not there", async () => {
    const store = await database();

    expect(await readSeqs(store, ann, [100, 10_000])).toEqual([]);
    expect(await readSeqs(store, ann, [])).toEqual([]);
  });

  it("leaves out the rows frozen by an open purge", async () => {
    const store = await database();

    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text: "按鈕改藍色", app: { appId: app, version: 1 } },
    });

    expect((await readSeqs(store, ann, [3, 11])).map(({ seq }) => seq)).toEqual([3, 11]);

    await createPurgeJob(store.query, {
      personId: ann,
      id: crypto.randomUUID(),
      what: "app",
      target: app,
      inventory: empty,
    });

    expect((await readSeqs(store, ann, [3, 11])).map(({ seq }) => seq)).toEqual([3]);
  });
});
