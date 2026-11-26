import type { Store } from "../store";

const update = `update device set seen_at = now() where person_id = $1 and id = $2`;

export async function touchDevice({ query }: Store, personId: string, id: string): Promise<void> {
  await query(update, [personId, id]);
}
