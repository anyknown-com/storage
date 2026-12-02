import type { Query } from "../query";
import { NotImportingError } from "./errors";
import { inTransaction } from "./in-transaction";

const lock = `select importing, coalesce(import_budget, 0)::float8 as budget
  from person where id = $1 for update`;

const others = `select coalesce(sum(bytes), 0)::float8 as bytes from import_object
  where person_id = $1 and key <> $2`;

const upsert = `insert into import_object (person_id, key, bytes) values ($1, $2, $3)
  on conflict (person_id, key) do update set bytes = excluded.bytes`;

export function recordImportObject(
  query: Query,
  personId: string,
  key: string,
  bytes: number,
): Promise<boolean> {
  return inTransaction(query, async () => {
    const [person] = await query<{ importing: boolean; budget: number }>(lock, [personId]);

    if (!person?.importing) throw new NotImportingError(personId);

    const [recorded] = await query<{ bytes: number }>(others, [personId, key]);

    if (recorded.bytes + bytes > person.budget) return false;

    await query(upsert, [personId, key, bytes]);

    return true;
  });
}
