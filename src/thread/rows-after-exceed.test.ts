import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { createPurgeJob } from "../purge/job/create-purge-job";
import { empty } from "../purge/job/fixture";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { rowsAfterExceed } from "./rows-after-exceed";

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
  for (const text of ["one", "two", "three", "four"])
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text },
    });

  return store;
}

describe("rowsAfterExceed", () => {
  it("false at exactly count rows", async () => {
    const store = await database();

    expect(await rowsAfterExceed(store, ann, 1, 3)).toBe(false);
    expect(await rowsAfterExceed(store, ann, 4, 0)).toBe(false);
  });

  it("true at count + 1", async () => {
    const store = await database();

    expect(await rowsAfterExceed(store, ann, 1, 2)).toBe(true);
    expect(await rowsAfterExceed(store, ann, 0, 3)).toBe(true);
  });

  it("frozen and excepted rows do not count", async () => {
    const store = await database();

    for (const kind of ["fire", "fire"] as const)
      await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind, body: {} });
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text: "按鈕改藍色", app: { appId: app, version: 1 } },
    });

    expect(await rowsAfterExceed(store, ann, 0, 6)).toBe(true);
    expect(await rowsAfterExceed(store, ann, 0, 4, ["fire"])).toBe(true);

    await createPurgeJob(store.query, {
      personId: ann,
      id: crypto.randomUUID(),
      what: "app",
      target: app,
      inventory: empty,
    });

    expect(await rowsAfterExceed(store, ann, 0, 6)).toBe(false);
    expect(await rowsAfterExceed(store, ann, 0, 5)).toBe(true);
    expect(await rowsAfterExceed(store, ann, 0, 4, ["fire"])).toBe(false);
    expect(await rowsAfterExceed(store, ann, 0, 3, ["fire"])).toBe(true);
  });

  it("another person's rows do not count", async () => {
    const store = await database();

    for (let n = 0; n < 5; n++)
      await appendRow(store, { personId: bob, id: crypto.randomUUID(), kind: "input", body: {} });

    expect(await rowsAfterExceed(store, ann, 0, 4)).toBe(false);
    expect(await rowsAfterExceed(store, bob, 0, 4)).toBe(true);
  });
});
