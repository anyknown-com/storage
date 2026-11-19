import type { Store } from "../store";
import { columns as rowColumns } from "../thread/row";
import { columns, type AppChange, type AppRestore, type AppRow } from "./app";
import { appBody } from "./app-body";
import { knownFrame } from "./known-frame";
import { liveOwner } from "./live-owner";
import { writeApp } from "./write-app";

const statement = `with owner as (${liveOwner}),
  source as (
    select v.manifest, v.shared_at from app as a join app_version as v on v.app_id = a.id
    where a.person_id = (select id from owner) and a.id = $3 and v.version = $4 and v.version < a.version
      and not a.purge_pending
  ),
  receipt as (
    insert into app_receipt (person_id, frame_id, kind, app_id)
    select $1, $2, 'app-restore', $3 from source
    on conflict (person_id, frame_id) do nothing
    returning app_id
  ),
  moved as (
    update app set version = version + 1,
      shared_version = case when (select shared_at from source) is not null then version + 1
        else shared_version end,
      updated_at = now()
    where id = (select app_id from receipt) and not purge_pending
    returning ${columns}
  ),
  added as (
    insert into app_version (app_id, version, manifest, note, restored_from, run_id, model,
      shared_at)
    select m.id, m.version, s.manifest, $9, $4, $7, $8,
      case when m."sharedVersion" = m.version then now() end
    from moved as m cross join source as s
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $5, 'app',
      $6, $7, $8, ${appBody("m", {
        version: "m.version",
        note: "$9::text",
        restoredFrom: "$4::int",
        shared: 'case when m."sharedVersion" = m.version then m.version end',
        by: "'person'",
      })}
    from moved as m
    returning ${rowColumns}
  )
  select i.*, to_jsonb(m) as app from inserted as i cross join moved as m`;

export async function restoreVersion(
  store: Store,
  restore: AppRestore,
  row: AppRow,
): Promise<AppChange> {
  const written = await writeApp(store, restore.personId, statement, [
    restore.personId,
    restore.frameId,
    restore.appId,
    restore.version,
    row.id,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    await store.vault.seal(restore.personId, ""),
  ]);

  if (written) return written;

  return (await knownFrame(store.query, restore.personId, restore.frameId)) ? "known" : null;
}
