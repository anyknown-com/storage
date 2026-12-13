import type { Query } from "../query";

export type FileReason = "lost" | "no-access" | "deleted";

const select = `select case
    when purged_at is not null then 'deleted'
    when not purge_pending and input_seq is not null and lost_at is not null then 'lost'
    else 'no-access'
  end as reason
  from file where person_id = $1 and id = $2
    and not exists (select from person where id = $1 and deleting_at is not null)`;

export async function readFileReason(
  query: Query,
  personId: string,
  id: string,
): Promise<FileReason> {
  const [row] = await query<{ reason: FileReason }>(select, [personId, id]);

  return row?.reason ?? "no-access";
}
