import type { Query } from "../../query";

const statement = `update app_viewer set seen_at = now()
  where app_id = $1 and email = lower($2) and seen_at is null
  returning seen_at as "seenAt"`;

export async function markSeen(query: Query, appId: string, email: string): Promise<Date | null> {
  const [row] = await query<{ seenAt: Date }>(statement, [appId, email]);

  return row?.seenAt ?? null;
}
