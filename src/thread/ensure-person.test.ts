import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { ensurePerson } from "./ensure-person";

async function database(): Promise<Query> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  await migrate(query);

  return query;
}

describe("ensurePerson", () => {
  it("makes the person once and returns the same person on a second call", async () => {
    const query = await database();

    const made = await ensurePerson(query, "ann@example.com");
    const again = await ensurePerson(query, "ann@example.com");

    expect(made).toMatchObject({ email: "ann@example.com" });
    expect(again).toEqual(made);
    expect(await query("select count(*)::int as n from person")).toEqual([{ n: 1 }]);
  });

  it("returns one person for two calls at once", async () => {
    const query = await database();

    const [ann, same, bob] = await Promise.all([
      ensurePerson(query, "ann@example.com"),
      ensurePerson(query, "ann@example.com"),
      ensurePerson(query, "bob@example.com"),
    ]);

    expect(same).toEqual(ann);
    expect(bob.id).not.toBe(ann.id);
    expect(await query("select count(*)::int as n from person")).toEqual([{ n: 2 }]);
  });
});
