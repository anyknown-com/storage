import type { Query } from "../query";
import { countStatement, exportStatement } from "./export-statement";
import { movedTables, type MovedCounts, type MovedTable } from "./moved-tables";

export type StoredRow = Record<string, unknown>;

export async function exportRows(
  query: Query,
  personId: string,
  table: MovedTable,
): Promise<StoredRow[]> {
  const rows = await query<{ row: StoredRow }>(exportStatement(table), [personId]);

  return rows.map(({ row }) => row);
}

export async function exportPerson(query: Query, personId: string): Promise<StoredRow> {
  const [{ row }] = await query<{ row: StoredRow }>(
    `select to_jsonb(p) as row from person p where id = $1`,
    [personId],
  );

  return row;
}

export async function movedCounts(query: Query, personId: string): Promise<MovedCounts> {
  const counts = await Promise.all(
    movedTables.map(async (table) => {
      const [{ n }] = await query<{ n: number }>(countStatement(table), [personId]);

      return [table, n] as const;
    }),
  );

  return Object.fromEntries(counts) as MovedCounts;
}
