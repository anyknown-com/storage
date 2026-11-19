import type { Store } from "../store";
import { columns as rowColumns } from "../thread/row";
import { columns, type AppRow, type AppWrite, type NewApp } from "./app";
import { appBody } from "./app-body";
import { freshAttempts } from "./fresh-attempts";
import { liveOwner } from "./live-owner";
import { sealManifest } from "./seal-manifest";
import { slugHeldByOther } from "./slug-held";
import { writeApp } from "./write-app";

const slugTaken = (slug: string, personId: string) =>
  `(${slugHeldByOther(slug, personId)} or exists (select from app where slug = ${slug}))`;

const create = `with owner as (${liveOwner}),
  fresh as (${freshAttempts("$6::jsonb", "null::jsonb")}),
  consumed as (
    delete from pending_bytes
    where person_id = $1 and key in (select key from fresh) and exists (select from owner)
      and not ${slugTaken("$3", "$1")}
    returning key
  ),
  created as (
    insert into app (id, person_id, slug, title, version, item_id)
    select $2, id, $3, $4, 1, $5 from owner
    where (select count(*) from consumed) = (select count(*) from fresh)
      and not ${slugHeldByOther("$3", "$1")}
    on conflict (slug) do nothing
    returning ${columns}
  ),
  added as (
    insert into app_version (app_id, version, manifest, note, run_id, model)
    select id, 1, $6::jsonb, $7, $9, $10 from created
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $8, 'app',
      $5, $9, $10, ${appBody("c", { version: "c.version", note: "$7::text", by: "'ai'" })}
    from created as c
    returning ${rowColumns}
  )
  select i.*, to_jsonb(c) as app from inserted as i cross join created as c`;

const taken = `select ${slugTaken("$1", "$2")} as taken`;

export async function createApp(
  store: Store,
  app: NewApp,
  row: Omit<AppRow, "itemId">,
): Promise<AppWrite | null> {
  const seal = (value: string) => store.vault.seal(app.personId, value);

  const written = await writeApp(store, app.personId, create, [
    app.personId,
    app.id,
    app.slug,
    await seal(app.title),
    app.itemId,
    JSON.stringify(await sealManifest(store, app.personId, app.manifest)),
    await seal(app.note),
    row.id,
    row.runId ?? null,
    row.model ?? null,
  ]);

  if (written) return written;

  const [{ taken: slugIsTaken }] = await store.query<{ taken: boolean }>(taken, [
    app.slug,
    app.personId,
  ]);

  if (slugIsTaken) return null;

  throw new Error(`App ${app.id} was not created: its owner or the intents of its blobs are gone.`);
}
