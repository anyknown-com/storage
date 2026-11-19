import type { Query } from "../query";
import type { LiveFile } from "./file";

const select = `select person_id as "personId", id, key from file
  where key collate "C" > $1 and ($2::text is null or key collate "C" <= $2)
    and lost_at is null and not purge_pending
  order by key collate "C"`;

export function readLiveKeysInRange(
  query: Query,
  after: string,
  through: string | null,
): Promise<LiveFile[]> {
  return query<LiveFile>(select, [after, through]);
}
