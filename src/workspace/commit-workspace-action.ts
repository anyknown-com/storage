import type { Query } from "../query";
import { lostSeqRace } from "../thread/lost-seq-race";
import { columns as rowColumns, type NewThreadRow, type ThreadRow } from "../thread/row";
import { rowParams } from "./row-params";
import {
  columns,
  type StoredWorkspace,
  type WorkspaceCommit,
  type WorkspaceRow,
} from "./workspace";

const commit = `with base as (
    select backup from workspace where person_id = $1 and scope = $2 and revision = $7
  ),
  fresh as (
    select regexp_replace($3::jsonb->>'key', '[^/]+$', '') as key
    where $3::jsonb->>'key' is distinct from (select backup->>'key' from base)
      and $3::jsonb->>'key' is not null
  ),
  consumed as (
    delete from pending_bytes
    where person_id = $1 and key in (select key from fresh) and exists (select from base)
    returning key
  ),
  output as (
    delete from pending_bytes
    where person_id = $1 and key = $13::jsonb->>'outputKey' and exists (select from base)
    returning key
  ),
  updated as (
    update workspace set backup = $3::jsonb, bytes = coalesce(($3::jsonb->>'size')::bigint, 0),
      repo = $4, base_ref = $5, base_sha = $6, revision = gen_random_uuid(), updated_at = now()
    where person_id = $1 and scope = $2 and revision = $7
      and (select count(*) from consumed) = (select count(*) from fresh)
      and ($13::jsonb->>'outputKey' is null or exists (select from output))
    returning ${columns}
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $8::uuid,
      $9::text, $10::uuid, $11::uuid, $12::text, $13::jsonb
    from updated
    returning ${rowColumns}
  )
  select i.*, to_jsonb(u) as workspace from inserted as i cross join updated as u`;

type Committed = ThreadRow & {
  workspace: Omit<StoredWorkspace, "updatedAt"> & { updatedAt: string };
};

export async function commitWorkspaceAction(
  query: Query,
  workspace: WorkspaceRow,
  base: string,
  row: Omit<NewThreadRow, "personId">,
): Promise<WorkspaceCommit | null> {
  const params = [
    ...rowParams(workspace),
    base,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    JSON.stringify(row.body),
  ];

  const [committed] = await query<Committed>(commit, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<Committed>(commit, params);

    throw error;
  });

  if (!committed) return null;

  const { workspace: stored, ...added } = committed;

  return { workspace: { ...stored, updatedAt: new Date(stored.updatedAt) }, row: added };
}
