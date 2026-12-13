import type { Store } from "../store";
import { columns, type SentCursor, type SentFile } from "./file";
import { openFile } from "./open-file";

const select = `select ${columns} from file
  where person_id = $1 and input_seq is not null and purged_at is null and lost_at is null
    and not purge_pending
    and not exists (select from person where id = $1 and deleting_at is not null)
    and ($2::bigint is null or input_seq < $2 or (input_seq = $2 and id > $3::uuid))
  order by input_seq desc, id
  limit $4`;

export async function readSentFiles(
  store: Store,
  personId: string,
  before: SentCursor | null,
  limit: number,
): Promise<SentFile[]> {
  const params = [personId, before?.inputSeq ?? null, before?.id ?? null, limit];
  const rows = await store.query<SentFile>(select, params);

  return Promise.all(rows.map((row) => openFile(store, personId, row)));
}
