import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { ensurePerson } from "./ensure-person";

async function database(): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  const store = await checkedStore(query);

  await migrate(query);

  return store;
}

describe("ensurePerson", () => {
  it("makes the person once and returns the same person on a second call", async () => {
    const store = await database();

    const made = await ensurePerson(store, "ann@example.com");
    const again = await ensurePerson(store, "ann@example.com");

    expect(made).toMatchObject({ email: "ann@example.com" });
    expect(again).toEqual(made);
    expect(await store.query("select count(*)::int as n from person")).toEqual([{ n: 1 }]);
  });

  it("returns one person for two calls at once", async () => {
    const store = await database();

    const [ann, same, bob] = await Promise.all([
      ensurePerson(store, "ann@example.com"),
      ensurePerson(store, "ann@example.com"),
      ensurePerson(store, "bob@example.com"),
    ]);

    expect(same).toEqual(ann);
    expect(bob.id).not.toBe(ann.id);
    expect(await store.query("select count(*)::int as n from person")).toEqual([{ n: 2 }]);
  });
});
