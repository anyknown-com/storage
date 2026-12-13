import type { Query } from "../query";
import type { Store } from "../store";
import { attached, columns, type StoredFile } from "./file";
import { openFile } from "./open-file";

export type FileReason = "lost" | "no-access" | "deleted";

const select = `select case
    when f.purge_pending or f.purged_at is not null then 'deleted'
    when not ${attached} then 'no-access'
    when f.lost_at is not null then 'lost'
  end as reason
  from file as f where f.person_id = $1 and f.id = $2
    and not exists (select from person where id = $1 and deleting_at is not null)`;

const detail = `select status.reason, visible.* from (${select}) as status
  left join (select ${columns} from file where person_id = $1 and id = $2) as visible
    on status.reason is null`;

type Detail = { reason: FileReason } | (StoredFile & { reason: null });

export async function readFileDetail(
  store: Store,
  personId: string,
  id: string,
): Promise<StoredFile | FileReason> {
  const [row] = await store.query<Detail>(detail, [personId, id]);

  if (!row) return "no-access";
  if (row.reason !== null) return row.reason;

  const { reason: _, ...file } = row;

  return openFile(store, personId, file);
}

export async function readFileReason(
  query: Query,
  personId: string,
  id: string,
): Promise<FileReason> {
  const [row] = await query<{ reason: FileReason | null }>(select, [personId, id]);

  return row?.reason ?? "no-access";
}
