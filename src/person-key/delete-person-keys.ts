import type { Query } from "../query";

const remove = `delete from person_key
  where person_id = $1 and not exists (select from person where id = $1)`;

export async function deletePersonKeys(query: Query, personId: string): Promise<void> {
  await query(remove, [personId]);
}
