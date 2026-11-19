import type { Json } from "../../seal";
import type { Store } from "../../store";
import { columns } from "../../thread/row";
import { receiptOf } from "../receipt/receipt-of";
import { charLength } from "./char-length";
import type { AppFeedback, AppInputWrite } from "./types";
import { writeInput } from "./write-input";

const statement = `with files as (
    select id, name, media_type, size, width, height from file
    where person_id = $1 and id = any($8::uuid[]) and input_seq is null
  ),
  source as (
    select a.item_id from app as a where a.id = $3 and a.person_id = $1 and not a.purge_pending
      and $9::int between 1 and 2000
      and (select count(*) from files) = cardinality($8::uuid[])
      and not exists (select 1 from thread where person_id = $1 and id = $2)
  ),
  ${receiptOf("app-feedback", "select item_id from source")},
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, 'input',
      source.item_id, $5::jsonb || jsonb_build_object('text', $4::text, 'app',
        jsonb_build_object('appId', app_id, 'version', $6::int, 'target', $7::jsonb)) ||
        case when cardinality($8::uuid[]) = 0 then '{}'::jsonb else jsonb_build_object('files', (
          select jsonb_agg(jsonb_build_object('id', id, 'name', name, 'mediaType', media_type,
            'size', size, 'width', width, 'height', height) order by array_position($8::uuid[], id))
          from files
        )) end
    from receipt cross join source
    returning ${columns}
  ),
  added as (
    insert into app_comment (app_id, id, number, author, text, target, version, input_seq)
    select $3, $2, (select coalesce(max(number), 0) + 1 from app_comment where app_id = $3),
      $1, $4, $7::jsonb, $6, seq from inserted
  ),
  attached as (
    update file set input_seq = inserted.seq from inserted
    where file.person_id = $1 and file.id in (select id from files)
  )
  select * from inserted`;

export async function appendFeedback(
  store: Store,
  feedback: AppFeedback,
): Promise<AppInputWrite | null> {
  return writeInput(store, statement, feedback, [
    feedback.version,
    JSON.stringify(await store.vault.seal(feedback.personId, (feedback.target ?? null) as Json)),
    feedback.fileIds ?? [],
    charLength(feedback.text),
  ]);
}
