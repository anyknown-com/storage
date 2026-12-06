import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import type { Query } from "../../query";
import type { TableSeal } from "../types";
import { sealInventory } from "./seal-inventory";

const tables: Record<string, TableSeal> = sealInventory;

async function assertSealCoverage(query: Query): Promise<void> {
  const columns = await query<{ table_name: string; column_name: string }>(`select
      table_name, column_name
    from information_schema.columns
    where table_schema = 'public'
    order by table_name, column_name`);

  const undeclared = columns
    .filter(({ table_name, column_name }) => !Object.hasOwn(tables[table_name] ?? {}, column_name))
    .map(({ table_name, column_name }) => `${table_name}.${column_name}`);

  if (undeclared.length) throw new Error(`Undeclared columns: ${undeclared.join(", ")}`);
}

describe("seal inventory coverage", () => {
  it("declares every column created by the migrations", async () => {
    const db = new PGlite();
    const query = pgWireQuery(db);

    try {
      await migrate(query);

      await expect(assertSealCoverage(query)).resolves.toBeUndefined();
    } finally {
      await db.close();
    }
  });

  it("declares apart paths only for walked kinds and never as clear paths", () => {
    const misplaced = Object.entries(tables).flatMap(([table, columns]) =>
      Object.entries(columns).flatMap(([column, rule]) => {
        if (typeof rule === "string" || !("apart" in rule)) return [];

        return Object.entries(rule.apart ?? {}).flatMap(([kind, apart]) =>
          Object.keys(apart)
            .filter((path) => !rule.walks[kind] || Object.hasOwn(rule.walks[kind], path))
            .map((path) => `${table}.${column}.${kind}.${path}`),
        );
      }),
    );

    expect(misplaced).toEqual([]);
    expect(Object.keys(sealInventory.thread.body.apart)).toEqual([
      "input",
      "response",
      "result",
      "sub-thread-summary",
      "sub-agent-result",
    ]);
  });

  it("reports a new column without a declaration", async () => {
    const db = new PGlite();
    const query = pgWireQuery(db);

    try {
      await migrate(query);
      await query("alter table thread add column note text");
      await query("create table public.untracked (person_id uuid not null)");

      await expect(assertSealCoverage(query)).rejects.toThrow(
        "Undeclared columns: thread.note, untracked.person_id",
      );
    } finally {
      await db.close();
    }
  });
});
