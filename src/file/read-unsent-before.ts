import type { Query } from "../query";
import type { NewFile } from "./file";

const select = `select f.person_id as "personId", f.id from file as f
  where f.input_seq is null and not f.purge_pending and f.lost_at is null and f.created_at < $1
    and not exists (select from memory_file as m where m.person_id = f.person_id and m.file_id = f.id)
    and not exists (select from person as p where p.id = f.person_id and p.deleting_at is not null)
  order by f.created_at, f.person_id, f.id
  limit $2`;

export function readUnsentBefore(
  query: Query,
  before: Date,
  limit: number,
): Promise<Pick<NewFile, "personId" | "id">[]> {
  return query<Pick<NewFile, "personId" | "id">>(select, [before, limit]);
}
