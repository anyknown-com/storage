import type { Query } from "../query";

const remove = `delete from app_slug_hold where held_until <= $1`;

export async function deleteEndedSlugHolds(query: Query, now: Date): Promise<void> {
  await query(remove, [now]);
}
