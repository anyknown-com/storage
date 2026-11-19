import type { Store } from "../store";

const remove = `delete from connection where person_id = $1 and provider = $2 and revision = $3
  returning provider`;

export async function deleteConnection(
  { query }: Store,
  personId: string,
  provider: string,
  base: string,
): Promise<boolean> {
  const removed = await query(remove, [personId, provider, base]);

  return removed.length > 0;
}
