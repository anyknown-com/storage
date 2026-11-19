import type { Query } from "../query";

const select = `select body->>'outputKey' as key from thread
  where person_id = $1 and kind = 'action' and body->>'actionId' = $2 and body ? 'outputKey'
  order by seq desc limit 1`;

export async function readOutputKey(
  query: Query,
  personId: string,
  actionId: string,
): Promise<string | null> {
  const [row] = await query<{ key: string }>(select, [personId, actionId]);

  return row?.key ?? null;
}
