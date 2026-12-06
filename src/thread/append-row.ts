import type { Store } from "../store";
import { openRow } from "./open-row";
import { columns, type NewThreadRow, type ThreadKind, type ThreadRow } from "./row";
import { sealBody } from "./seal-body";

// a person marked deleting gets no new input; rows of runs in flight still land
const insert = `with open as (
    select $3 <> 'input' or not exists (
      select 1 from person where id = $1 and deleting_at is not null) as ok
  ),
  intent as (
    delete from pending_bytes where person_id = $1 and key = $9::text returning key
  ),
  listed as (
    select id, name, media_type, size, width, height, input_seq from file
    where person_id = $1 and id = any($8::uuid[])
  ),
  allowed as (
    select count(*) = cardinality($8::uuid[]) as ok from listed
    where input_seq is null
      or input_seq = (select seq from thread where person_id = $1 and id = $2)
  ),
  refs as (
    select jsonb_agg(
      jsonb_build_object('id', id, 'name', name, 'mediaType', media_type, 'size', size,
        'width', width, 'height', height)
      order by array_position($8::uuid[], id)) as files
    from listed
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, sub_thread_id, run_id, model, body)
    select $1, thread_next_seq($1), $2, $3, $4, $10::uuid, $5,
      $6, case when cardinality($8::uuid[]) = 0 then $7::jsonb
        else $7::jsonb || jsonb_build_object('files', (select files from refs)) end
    where (select ok from allowed) and (select ok from open)
      and ($9::text is null or exists (select from intent))
    on conflict (person_id, id) do nothing
    returning ${columns}
  ),
  attached as (
    update file set input_seq = inserted.seq from inserted
    where file.person_id = $1 and file.id = any($8::uuid[])
  ),
  touched as (
    update sub_thread set last_seq = inserted.seq, updated_at = now() from inserted
    where sub_thread.person_id = $1 and sub_thread.id = $10
  )
  select r.*, o.ok as open, $9::text is null or exists (select from intent) as consumed
  from open as o left join (
    select * from inserted
    union all
    select ${columns} from thread where person_id = $1 and id = $2 and (select ok from allowed)
  ) as r on true`;

type Stored = { [Key in keyof ThreadRow]: ThreadRow[Key] | null } & {
  open: boolean;
  consumed: boolean;
};

export async function appendRow(
  store: Store,
  row: NewThreadRow & { consumes: string },
): Promise<ThreadRow | "intent-gone" | "deleting">;

export async function appendRow(
  store: Store,
  row: NewThreadRow & { kind: Exclude<ThreadKind, "input"> },
): Promise<ThreadRow>;

export async function appendRow(store: Store, row: NewThreadRow): Promise<ThreadRow | "deleting">;

export async function appendRow(
  store: Store,
  row: NewThreadRow,
  fileIds: string[],
): Promise<ThreadRow | "unknown-file" | "deleting">;

export async function appendRow(
  store: Store,
  row: NewThreadRow & { consumes?: string },
  fileIds: string[] = [],
): Promise<ThreadRow | "unknown-file" | "intent-gone" | "deleting"> {
  if (row.itemId && row.subThreadId)
    throw new Error(`thread row ${row.id} has both an item and a sub-thread`);

  const params = [
    row.personId,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    JSON.stringify(await sealBody(store, row.personId, row.kind, row.body)),
    fileIds,
    row.consumes ?? null,
    row.subThreadId ?? null,
  ];

  const [{ open, consumed, ...stored }] = await store.query<Stored>(insert, params);

  if (stored.id !== null) return openRow(store, row.personId, stored as ThreadRow);

  if (!open) return "deleting";

  return consumed ? "unknown-file" : "intent-gone";
}
