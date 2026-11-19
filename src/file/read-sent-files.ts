import type { Query } from "../query";
import { columns, type SentCursor, type SentFile } from "./file";

const select = `select ${columns} from file
  where person_id = $1 and input_seq is not null and purged_at is null and lost_at is null
    and ($2::bigint is null or input_seq < $2 or (input_seq = $2 and id > $3::uuid))
  order by input_seq desc, id
  limit $4`;

export function readSentFiles(
  query: Query,
  personId: string,
  before: SentCursor | null,
  limit: number,
): Promise<SentFile[]> {
  return query<SentFile>(select, [personId, before?.inputSeq ?? null, before?.id ?? null, limit]);
}
