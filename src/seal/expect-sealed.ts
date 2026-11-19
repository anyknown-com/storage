import { expect } from "vitest";
import type { Query } from "../query";
import { clearPathsOf } from "./clear-paths-of";
import { sealInventory } from "./inventory";
import { isToken, type Json } from "./text";
import type { ColumnSeal } from "./types";
import { openWalk } from "./walk";

type Row = Record<string, Json>;

const anyToken = async () => null;

async function holdsClear(rule: ColumnSeal, value: Json, row: Row): Promise<boolean> {
  if (value === null || rule === "clear" || rule === "sealed-elsewhere") return false;
  if (rule === "sealed") return !isToken(value);

  const paths = clearPathsOf(rule, "walkBy" in rule ? row[rule.walkBy] : undefined);

  return openWalk(value, paths, anyToken).then(
    () => false,
    () => true,
  );
}

export async function expectSealed(query: Query, table: keyof typeof sealInventory) {
  const rules: Record<string, ColumnSeal> = sealInventory[table];
  const rows = await query<Row>(`select * from "${table}"`);
  const clear: string[] = [];

  for (const [index, row] of rows.entries()) {
    for (const [column, rule] of Object.entries(rules)) {
      if (await holdsClear(rule, row[column] ?? null, row)) clear.push(`${column} of row ${index}`);
    }
  }

  expect(clear, `clear content in ${table}`).toEqual([]);
}
