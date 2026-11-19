import type { Query } from "../query";
import type { LostFile } from "./file";

const select = `select person_id as "personId", id, lost_at as "lostAt" from file
  where lost_at is not null and lost_reported_at is null
    and ($1::uuid is null or person_id = $1::uuid)
  order by lost_at, person_id, id`;

export function readUnreportedLost(
  query: Query,
  personId: string | null = null,
): Promise<LostFile[]> {
  return query<LostFile>(select, [personId]);
}
