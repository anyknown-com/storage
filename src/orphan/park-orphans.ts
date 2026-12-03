import type { Query } from "../query";

const upsert = `insert into orphan_seen (key, etag, seen_at)
  select key, etag, $3 from unnest($1::text[], $2::text[]) as s(key, etag)
  on conflict (key) do update set etag = excluded.etag, seen_at = excluded.seen_at
    where orphan_seen.etag <> excluded.etag`;

export async function parkOrphans(
  query: Query,
  seen: { key: string; etag: string }[],
  now: Date,
): Promise<void> {
  if (seen.length === 0) return;

  await query(upsert, [seen.map((s) => s.key), seen.map((s) => s.etag), now]);
}
