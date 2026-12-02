import type { DataKey } from "../person-key/data-key";
import { insertDataKey } from "../person-key/insert-data-key";
import type { Query } from "../query";
import { HasDataError } from "./errors";
import type { StoredRow } from "./export-rows";
import { hasPersonData } from "./has-person-data";
import { inTransaction } from "./in-transaction";

export type Adoption = {
  signedIn: string;
  person: StoredRow;
  keys: DataKey[];
  objectBudget?: number;
};

const cloudColumns = ["email", "auth_user_id", "plan", "plan_until", "terms_version", "terms_at"];

const lock = `select to_jsonb(p) as row from person p where id = $1 for update`;

const insert = `insert into person select (json_populate_record(null::person, $1::json)).*`;

export async function adoptPerson(
  query: Query,
  { signedIn, person, keys, objectBudget }: Adoption,
) {
  const personId = String(person.id);

  await inTransaction(query, async () => {
    const [stored] = await query<{ row: StoredRow }>(lock, [signedIn]);

    if (!stored) throw new HasDataError(signedIn);

    if (signedIn === personId && stored.row.importing) {
      await query(`update person set import_budget = $2 where id = $1`, [
        personId,
        objectBudget ?? null,
      ]);

      return;
    }

    if (await hasPersonData(query, signedIn)) throw new HasDataError(signedIn);

    const kept = Object.fromEntries(cloudColumns.map((column) => [column, stored.row[column]]));

    await query(`delete from person_key where person_id = $1`, [signedIn]);
    await query(`delete from person where id = $1`, [signedIn]);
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
