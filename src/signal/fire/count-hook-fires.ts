import type { Store } from "../../store";

const select = `select count(*)::int as count from thread
  where person_id = $1 and kind = 'fire' and body->>'signalId' = $2
    and body->>'cause' = 'hook' and created_at > $3`;

export async function countHookFires(
  { query }: Store,
  personId: string,
  signalId: string,
  since: Date,
): Promise<number> {
  const [row] = await query<{ count: number }>(select, [personId, signalId, since]);

  return row?.count ?? 0;
}
