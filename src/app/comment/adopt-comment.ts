import type { Store } from "../../store";
import { columns } from "../../thread/row";
import { receiptOf } from "../receipt/receipt-of";
import { charLength } from "./char-length";
import type { AppAdoption, AppInputWrite } from "./types";
import { writeInput } from "./write-input";

const statement = `with source as (
    select c.version, a.item_id from app_comment as c join app as a on a.id = c.app_id
    where a.person_id = $1 and c.app_id = $3 and c.id = $6 and c.author <> $1
      and c.parent_id is null and $7::int <= 2000 and not a.purge_pending
      and not exists (select 1 from thread where person_id = $1 and id = $2)
  ),
  ${receiptOf("app-adopt", "select item_id from source")},
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, 'input',
      source.item_id, $5::jsonb || jsonb_build_object('text', $4::text, 'app',
        jsonb_build_object('appId', app_id, 'version', source.version, 'comment', $6::uuid))
    from receipt cross join source
    returning ${columns}
  ),
  adopted as (
    update app_comment set adopted_seq = inserted.seq from inserted
    where app_id = $3 and app_comment.id = $6
  )
  select * from inserted`;

export function adoptComment(store: Store, adoption: AppAdoption): Promise<AppInputWrite | null> {
  return writeInput(store, statement, adoption, [adoption.commentId, charLength(adoption.text)]);
}
