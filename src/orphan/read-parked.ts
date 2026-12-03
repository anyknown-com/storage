import type { Query } from "../query";
import type { ParkedOrphan } from "./orphan";

const select = `select key, etag, seen_at as "seenAt" from orphan_seen where key = any($1::text[])
  order by key`;

export async function readParked(query: Query, keys: string[]): Promise<ParkedOrphan[]> {
  if (keys.length === 0) return [];

  return query<ParkedOrphan>(select, [keys]);
}
