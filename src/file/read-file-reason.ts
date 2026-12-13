import type { Query } from "../query";
import { lostAttachment } from "./file";

export type FileReason = "lost" | "no-access" | "deleted";

const select = `select case
    when f.purge_pending or f.purged_at is not null then 'deleted'
    when ${lostAttachment} then 'lost'
    else 'no-access'
  end as reason
  from file as f where f.person_id = $1 and f.id = $2
    and not exists (select from person where id = $1 and deleting_at is not null)`;

export async function readFileReason(
  query: Query,
  personId: string,
  id: string,
): Promise<FileReason> {
  const [row] = await query<{ reason: FileReason }>(select, [personId, id]);

  return row?.reason ?? "no-access";
}
