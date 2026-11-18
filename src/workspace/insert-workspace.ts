import type { Query } from "../query";
import { rowParams } from "./row-params";
import { columns, type StoredWorkspace, type WorkspaceRow } from "./workspace";

const insert = `insert into workspace (person_id, scope, backup, repo, base_ref, base_sha, revision)
  values ($1, $2, $3::jsonb, $4, $5, $6, gen_random_uuid())
  on conflict (person_id, scope) do nothing
  returning ${columns}`;

export async function insertWorkspace(
  query: Query,
  row: WorkspaceRow,
): Promise<StoredWorkspace | null> {
  const [stored] = await query<StoredWorkspace>(insert, rowParams(row));

  return stored ?? null;
}
