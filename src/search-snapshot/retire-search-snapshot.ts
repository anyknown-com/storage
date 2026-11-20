import type { Query } from "../query";

const statement = `update search_snapshot set state = 'retired'
  where person_id = $1 and ($2::text is null or key = $2) and state in ('staged', 'live', 'lost')`;

export async function retireSearchSnapshot(
  query: Query,
  personId: string,
  key: string | null,
): Promise<void> {
  await query(statement, [personId, key]);
}
