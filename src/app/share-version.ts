import type { Store } from "../store";
import { columns as rowColumns } from "../thread/row";
import { columns, type AppChange, type AppRow, type AppShare } from "./app";
import { appBody } from "./app-body";
import { knownFrame } from "./known-frame";
import { writeApp } from "./write-app";

const statement = `with target as (
    select a.id, v.note from app as a join app_version as v on v.app_id = a.id
    where a.person_id = $1 and a.id = $3 and v.version = $4 and a.visibility <> 'private'
      and a.shared_version is distinct from $4 and not a.purge_pending
  ),
  receipt as (
    insert into app_receipt (person_id, frame_id, kind, app_id)
    select $1, $2, 'app-share', $3 from target
    on conflict (person_id, frame_id) do nothing
    returning app_id
  ),
  moved as (
    update app set shared_version = $4, updated_at = now()
    where id = (select app_id from receipt)
    returning ${columns}
  ),
  seen as (
    update app_version set shared_at = now() where app_id = (select id from moved) and version = $4
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $6, 'app',
      $7, $8, $9, ${appBody("m", {
        version: "$4::int",
        note: "t.note",
        shared: "$4::int",
        by: "$5::text",
      })}
    from moved as m cross join target as t
    returning ${rowColumns}
  )
  select i.*, to_jsonb(m) as app from inserted as i cross join moved as m`;

export async function shareVersion(store: Store, share: AppShare, row: AppRow): Promise<AppChange> {
  const written = await writeApp(store, share.personId, statement, [
    share.personId,
    share.frameId,
    share.appId,
    share.version,
    share.by,
    row.id,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
  ]);

  if (written) return written;

  return (await knownFrame(store.query, share.personId, share.frameId)) ? "known" : null;
}
