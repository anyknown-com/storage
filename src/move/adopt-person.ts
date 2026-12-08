import type { DataKey } from "../person-key/data-key";
import { insertDataKey } from "../person-key/insert-data-key";
import type { Query } from "../query";
import { HasDataError } from "./errors";
import type { StoredRow } from "./export-rows";
import { inTransaction } from "./in-transaction";

export type Adoption = {
  signedIn: string;
  person: StoredRow;
  keys: DataKey[];
  objectBudget?: number;
};

const cloudColumns = ["email", "auth_user_id", "plan", "plan_until", "terms_version", "terms_at"];

const adopt = `select move_adopt_person($1, $2, $3) as row`;

const insert = `insert into person select (json_populate_record(null::person, $1::json)).*`;

export async function adoptPerson(
  query: Query,
  { signedIn, person, keys, objectBudget }: Adoption,
) {
  const personId = String(person.id);

  await inTransaction(query, async () => {
    const [{ row }] = await query<{ row: StoredRow | null }>(adopt, [
      signedIn,
      personId,
      objectBudget ?? null,
    ]);

    if (!row) throw new HasDataError(signedIn);

    if (signedIn === personId && row.importing) return;

    const kept = Object.fromEntries(cloudColumns.map((column) => [column, row[column]]));

    await query(insert, [
      JSON.stringify({
        ...person,
        ...kept,
        deleting_at: null,
        importing: true,
        import_budget: objectBudget ?? null,
      }),
    ]);

    for (const key of keys) await insertDataKey(query, { personId, ...key });
  });
}
