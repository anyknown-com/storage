import { describe, expect, it } from "vitest";
import type { Query } from "../query";
import { database } from "./fixture";
import { keyPlaces } from "./key-places";
import { keylessColumns } from "./keyless-columns";

const placed = new Set<string>(Object.values(keyPlaces).map(({ column }) => column));

async function assertKeyCoverage(query: Query): Promise<void> {
  const columns = await query<{ name: string }>(`select table_name || '.' || column_name as name
    from information_schema.columns
    where table_schema = 'public'
      and (data_type in ('jsonb', 'ARRAY') or data_type = 'text' and column_name ~ '(^|_)key$')
    order by 1`);

  const unclassified = columns
    .map(({ name }) => name)
    .filter((name) => !placed.has(name) && !Object.hasOwn(keylessColumns, name));

  if (unclassified.length) throw new Error(`Unclassified key columns: ${unclassified.join(", ")}`);
}

describe("key coverage", () => {
  it("classifies every column that can hold an object key", async () => {
    await expect(assertKeyCoverage(await database())).resolves.toBeUndefined();
  });

  it("reports a new column without a classification", async () => {
    const query = await database();

    await query("alter table workspace add column archive_key text");

    await expect(assertKeyCoverage(query)).rejects.toThrow(
      "Unclassified key columns: workspace.archive_key",
    );
  });
});
