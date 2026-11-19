import { clearPathsOf, type Json, openWalk, sealInventory, sealWalk } from "../seal";
import type { Store } from "../store";
import { lostSeqRace } from "../thread/lost-seq-race";
import { columns as rowColumns, type NewThreadRow, type ThreadRow } from "../thread/row";
import { openWorkspace } from "./open-workspace";
import { rowParams } from "./row-params";
import {
  columns,
  type StoredWorkspace,
  type WorkspaceCommit,
  type WorkspaceRow,
} from "./workspace";

const commit = `with updated as (
    update workspace set backup = $3::jsonb, bytes = coalesce(($3::jsonb->>'size')::bigint, 0),
      repo = $4, base_ref = $5, base_sha = $6, revision = gen_random_uuid(), updated_at = now()
    where person_id = $1 and scope = $2 and revision = $7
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
  store: Store,
  workspace: WorkspaceRow,
  base: string,
  row: Omit<NewThreadRow, "personId">,
): Promise<WorkspaceCommit | null> {
  const { personId } = workspace;
  const bodyPaths = clearPathsOf(sealInventory.thread.body, row.kind);

  const body = await sealWalk(row.body as Json, bodyPaths, (value) =>
    store.vault.seal(personId, value),
  );

  const params = [
    ...(await rowParams(store, workspace)),
    base,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    JSON.stringify(body),
  ];

  const [committed] = await store.query<Committed>(commit, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<Committed>(commit, params);

    throw error;
  });

  if (!committed) return null;

  const { workspace: stored, ...added } = committed;

  return {
    workspace: await openWorkspace(store, personId, {
      ...stored,
      updatedAt: new Date(stored.updatedAt),
    }),
    row: {
      ...added,
      body: await openWalk(added.body as Json, bodyPaths, (token) =>
        store.vault.open(personId, token),
      ),
    },
  };
}
