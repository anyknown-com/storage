import type { Query } from "../query";
import { columns as rowColumns } from "../thread/row";
import { columns, type AppRow, type AppWrite, type NewApp } from "./app";
import { appBody } from "./app-body";
import { slugHeldByOther } from "./slug-held";
import { writeApp } from "./write-app";

const create = `with created as (
    insert into app (id, person_id, slug, title, version, item_id)
    select $2, $1, $3, $4, 1, $5 where not ${slugHeldByOther("$3", "$1")}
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

export function createApp(
  query: Query,
  app: NewApp,
  row: Omit<AppRow, "itemId">,
): Promise<AppWrite | null> {
  return writeApp(query, create, [
    app.personId,
    app.id,
    app.slug,
    app.title,
    app.itemId,
    JSON.stringify(app.manifest),
    app.note,
    row.id,
    row.runId ?? null,
    row.model ?? null,
  ]);
}
