import { browserSavedItemLimit, browserSavedProfileLimit } from "../browser-saved";
import type { Query } from "../query";
import { NotImportingError, SavedImportFullError } from "./errors";
import { countStatement, importStatement } from "./export-statement";
import type { StoredRow } from "./export-rows";
import { inTransaction } from "./in-transaction";
import { movedCounts } from "./export-rows";
import type { CountedTable, MovedCounts } from "./moved-tables";

const lock = `select importing from person where id = $1 for update`;

const tooMany = `select 1 from browser_saved_item where person_id = $1 and deleted_at is null
  group by profile_id having count(*) > $2 limit 1`;

async function whileImporting<Result>(
  query: Query,
  personId: string,
  table: CountedTable,
  run: () => Promise<Result>,
) {
  return inTransaction(query, async () => {
    const saved = table === "browser_saved_profile" || table === "browser_saved_item";

    const [person] = await query<{ importing: boolean | null }>(
      saved ? lock : `select move_person_importing($1) as importing`,
      [personId],
    );

    if (!person?.importing) throw new NotImportingError(personId);

    return run();
  });
}

export async function isImporting(query: Query, personId: string): Promise<boolean> {
  const [person] = await query<{ importing: boolean }>(
    `select importing from person where id = $1`,
    [personId],
  );

  return Boolean(person?.importing);
}

export function importRows(
  query: Query,
  personId: string,
  table: CountedTable,
  rows: StoredRow[],
): Promise<number> {
  return whileImporting(query, personId, table, async () => {
    await query(importStatement(table), [personId, JSON.stringify(rows)]);

    const [{ n }] = await query<{ n: number }>(countStatement(table), [personId]);

    if (table === "browser_saved_profile" && n > browserSavedProfileLimit)
      throw new SavedImportFullError();

    if (table === "browser_saved_item" && n > browserSavedItemLimit) {
      const [over] = await query(tooMany, [personId, browserSavedItemLimit]);

      if (over) throw new SavedImportFullError();
    }

    return n;
  });
}

export type Finish = { done: boolean; counts: MovedCounts; missing: CountedTable[] };

export function finishImport(
  query: Query,
  personId: string,
  expected: MovedCounts,
): Promise<Finish> {
  return inTransaction(query, async () => {
    const [person] = await query<{ importing: boolean }>(lock, [personId]);

    if (!person) throw new NotImportingError(personId);

    const counts = await movedCounts(query, personId);

    const missing = (Object.keys(counts) as CountedTable[]).filter(
      (table) => counts[table] !== expected[table],
    );

    if (!person.importing) {
      if (missing.length > 0) throw new NotImportingError(personId);

      return { done: true, counts, missing };
    }

    if (missing.length === 0) {
      await query(`update person set importing = false, import_budget = null where id = $1`, [
        personId,
      ]);
      await query(`delete from import_object where person_id = $1`, [personId]);
    }

    return { done: missing.length === 0, counts, missing };
  });
}
