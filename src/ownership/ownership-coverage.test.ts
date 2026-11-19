import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { nonPersonTables } from "./non-person-tables";
import { ownershipInventory } from "./ownership-inventory";

async function assertOwnershipCoverage(query: Query): Promise<void> {
  const tables = await query<{ table_name: string }>(`select table_name
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
    order by table_name`);

  const unclassified = tables
    .map(({ table_name }) => table_name)
    .filter(
      (table) =>
        !Object.hasOwn(ownershipInventory, table) && !Object.hasOwn(nonPersonTables, table),
    );

  if (unclassified.length)
    throw new Error(`Unclassified public tables: ${unclassified.join(", ")}`);
}

describe("ownership coverage", () => {
  it("classifies every public table created by the migrations", async () => {
    const db = new PGlite();
    const query = pgWireQuery(db);

    try {
      await migrate(query);

      await expect(assertOwnershipCoverage(query)).resolves.toBeUndefined();
    } finally {
      await db.close();
    }
  });

  it("reports a new public table without a classification", async () => {
    const db = new PGlite();
    const query = pgWireQuery(db);

    try {
      await migrate(query);
      await query("create table public.untracked_person_data (person_id uuid not null)");

      await expect(assertOwnershipCoverage(query)).rejects.toThrow(
        "Unclassified public tables: untracked_person_data",
      );
    } finally {
      await db.close();
    }
  });
});
