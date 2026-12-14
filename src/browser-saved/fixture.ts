import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";

export const owner = crypto.randomUUID();
export const other = crypto.randomUUID();
export const profile = crypto.randomUUID();

export async function setup() {
  const db = new PGlite();

  onTestFinished(() => db.close());

  const query = pgWireQuery(db);

  await migrate(query);
  await query(
    "insert into person (id, email) values ($1, 'a@example.test'), ($2, 'b@example.test')",
    [owner, other],
  );

  return testStore(query);
}
