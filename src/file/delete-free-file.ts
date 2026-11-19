import type { Query } from "../query";
import type { FreeFileDelete } from "./file";

const remove = `with removed as (
    delete from file where person_id = $1 and id = $2 and input_seq is null and purged_at is null
      and not exists (select from memory_file where person_id = $1 and file_id = $2)
    returning key
  )
  select (select key from removed) as key,
    exists (select from file where person_id = $1 and id = $2 and purged_at is null) as found`;

export async function deleteFreeFile(
  query: Query,
  personId: string,
  id: string,
): Promise<FreeFileDelete> {
  const [{ key, found }] = await query<{ key: string | null; found: boolean }>(remove, [
    personId,
    id,
  ]);

  if (key !== null) return { key };

  return found ? "attached" : "none";
}
