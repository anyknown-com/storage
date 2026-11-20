import type { Query } from "../query";
import type { BytesIntent } from "./pending-bytes";

const select = `select person_id as "personId", p.key, made_at as "madeAt", upload_id as "uploadId"
  from pending_bytes p
  where exists (select from unnest($1::text[]) as k(key) where starts_with(k.key, p.key))`;

export function readIntentsCovering(query: Query, keys: string[]): Promise<BytesIntent[]> {
  return query<BytesIntent>(select, [keys]);
}
