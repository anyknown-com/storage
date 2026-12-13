import type { Store } from "../store";
import { columns as rowColumns } from "../thread/row";
import { columns, type AppPublish, type AppRow, type AppWrite } from "./app";
import { appBody } from "./app-body";
import { workingLineage } from "./comment/delivery";
import { freshAttempts } from "./fresh-attempts";
import { liveOwner } from "./live-owner";
import { sealManifest } from "./seal-manifest";
import { writeApp } from "./write-app";

const statement = `with recursive ${workingLineage("$2")}, owner as (${liveOwner}),
  base as (
    select v.manifest from app as a join app_version as v on v.app_id = a.id and v.version = a.version
    where a.person_id = (select id from owner) and a.id = $2 and a.version = $3
      and not a.purge_pending
  ),
  fresh as (${freshAttempts("$4::jsonb", "(select manifest from base)")}),
  consumed as (
    delete from pending_bytes
    where person_id = $1 and key in (select key from fresh) and exists (select from base)
    returning key
  ),
  moved as (
    update app set version = version + 1, updated_at = now()
    where person_id = $1 and id = $2 and version = $3 and not purge_pending
      and exists (select from base)
      and (select count(*) from consumed) = (select count(*) from fresh)
    returning ${columns}
  ),
  added as (
    insert into app_version (app_id, version, manifest, note, run_id, model)
    select id, version, $4::jsonb, $5, $9, $10 from moved
  ),
  resolved as (
    update app_comment as c set resolved_at = now(), fixed_in_version = (select version from moved)
    where app_id = (select id from moved) and id = any($6::uuid[])
      and (c.fixed_in_version is null or c.fixed_in_version not in (select version from working))
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, thread_next_seq($1), $7, 'app',
      $8, $9, $10, ${appBody("m", { version: "m.version", note: "$5::text", by: "'ai'" })}
    from moved as m
    returning ${rowColumns}
  )
  select i.*, to_jsonb(m) as app from inserted as i cross join moved as m`;

export async function publishVersion(
  store: Store,
  publish: AppPublish,
  row: AppRow,
): Promise<AppWrite | null> {
  return writeApp(store, publish.personId, statement, [
    publish.personId,
    publish.appId,
    publish.base,
    JSON.stringify(await sealManifest(store, publish.personId, publish.manifest)),
    await store.vault.seal(publish.personId, publish.note),
    publish.resolves,
    row.id,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
  ]);
}
