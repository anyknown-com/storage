import { inTransaction } from "../move/in-transaction";
import type { Json } from "../seal";
import { writeSetting } from "../setting/write-setting";
import type { Store } from "../store";
import type { ArchiveDelta, HistoryScope } from "./types";

export const viewCapBytes = 96 * 1024;

export const mainHistoryScope: HistoryScope = { settingName: "view:main", archivePrefix: "" };

export class ViewTooLargeError extends Error {
  constructor(bytes: number, name: string) {
    super(`${name} is ${bytes} bytes of JSON, over the ${viewCapBytes} byte cap`);
    this.name = "ViewTooLargeError";
  }
}

const lockLive = `select 1 from person where id = $1 and purge_epoch = $2 and deleting_at is null for update`;

const eraseOlder = `delete from history_archive where person_id = $1 and epoch < $2`;

const upsertHeaders = `insert into history_archive (person_id, epoch, id, at_ms, kind, line)
  select $1, $2, d.value->>'id',
    (array_agg((d.value->>'atMs')::bigint order by d.position))[1],
    (array_agg(d.value->>'kind' order by d.position desc))[1],
    (array_agg(d.value->'line' order by d.position desc) filter (where d.value->'line' <> 'null'))[1]
  from jsonb_array_elements($3::jsonb) with ordinality as d(value, position)
  group by d.value->>'id'
  on conflict (person_id, epoch, id) do update set kind = excluded.kind, line = coalesce(excluded.line, history_archive.line)`;

const appendMembers = `insert into history_member (person_id, epoch, id, ordinal, entry_id)
  select $1, $2, m.id, last.ordinal + row_number() over (partition by m.id order by m.delta, m.position), m.entry_id
  from (select d.value->>'id' as id, d.position as delta, e.entry_id, e.position,
      min(d.position) over (partition by d.value->>'id', e.entry_id) as first
    from jsonb_array_elements($3::jsonb) with ordinality as d(value, position)
    cross join jsonb_array_elements_text(d.value->'members') with ordinality as e(entry_id, position)) as m
  cross join lateral (select coalesce(max(ordinal), -1) as ordinal from history_member
    where person_id = $1 and epoch = $2 and id = m.id) as last
  where m.delta = m.first and not exists (select from history_member
    where person_id = $1 and epoch = $2 and id = m.id and entry_id = m.entry_id)`;

const bytesOf = (value: Json) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

async function sealLine(store: Store, personId: string, line: Json | null) {
  if (line === null) return null;

  return store.vault.seal(personId, line);
}

export async function commitHistory(
  store: Store,
  personId: string,
  expectedEpoch: number,
  baseVersion: number,
  nextView: Json,
  deltas: ArchiveDelta[],
  { settingName, archivePrefix }: HistoryScope = mainHistoryScope,
): Promise<boolean> {
  const bytes = bytesOf(nextView);

  if (bytes > viewCapBytes) throw new ViewTooLargeError(bytes, settingName);

  const lines = await Promise.all(deltas.map(({ line }) => sealLine(store, personId, line)));

  return inTransaction(store.query, async () => {
    const [live] = await store.query(lockLive, [personId, expectedEpoch]);

    if (live === undefined) return false;

    // a purge statement that waited on our lock cannot see rows we committed under the old epoch
    await store.query(eraseOlder, [personId, expectedEpoch]);

    const view = await writeSetting(store, {
      personId,
      name: settingName,
      base: baseVersion,
      value: nextView,
    });

    if (view === null) return false;

    if (deltas.length === 0) return true;

    const rows = JSON.stringify(
      deltas.map((delta, index) => ({
        ...delta,
        id: archivePrefix + delta.id,
        line: lines[index],
      })),
    );

    await store.query(upsertHeaders, [personId, expectedEpoch, rows]);
    await store.query(appendMembers, [personId, expectedEpoch, rows]);

    return true;
  });
}
