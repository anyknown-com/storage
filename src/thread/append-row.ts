import type { Query } from "../query";
import { lostSeqRace } from "./lost-seq-race";
import { columns, type NewThreadRow, type ThreadRow } from "./row";

const insert = `with listed as (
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
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, $3, $4, $5,
      $6, case when cardinality($8::uuid[]) = 0 then $7::jsonb
        else $7::jsonb || jsonb_build_object('files', (select files from refs)) end
    where (select ok from allowed)
    on conflict (person_id, id) do nothing
    returning ${columns}
  ),
  attached as (
    update file set input_seq = inserted.seq from inserted
    where file.person_id = $1 and file.id = any($8::uuid[])
  )
  select * from inserted
  union all
  select ${columns} from thread where person_id = $1 and id = $2 and (select ok from allowed)`;

export async function appendRow(query: Query, row: NewThreadRow): Promise<ThreadRow>;

export async function appendRow(
  query: Query,
  row: NewThreadRow,
  fileIds: string[],
): Promise<ThreadRow | "unknown-file">;

export async function appendRow(
  query: Query,
  row: NewThreadRow,
  fileIds: string[] = [],
): Promise<ThreadRow | "unknown-file"> {
  const params = [
    row.personId,
    row.id,
    row.kind,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
    JSON.stringify(row.body),
    fileIds,
  ];

  const [stored] = await query<ThreadRow>(insert, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return query<ThreadRow>(insert, params);

    throw error;
  });

  return stored ?? "unknown-file";
}
