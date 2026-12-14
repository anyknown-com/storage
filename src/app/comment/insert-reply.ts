import type { Store } from "../../store";
import { receiptOf } from "../receipt/receipt-of";
import type { AppReceiptResult } from "../receipt/types";
import { writeReceipt } from "../receipt/write-receipt";
import { charLength } from "./char-length";
import type { AppReply } from "./types";

const kind = "app-reply";

const statement = `with parent as (
    select c.version from app_comment as c join app as a on a.id = c.app_id
    where a.person_id = $1 and c.app_id = $3 and c.id = $4 and c.parent_id is null
      and not a.purge_pending
      and $6::int between 1 and 2000
  ),
  ${receiptOf(kind, "select version from parent")},
  added as (
    insert into app_comment (app_id, id, author, parent_id, text, version)
    select app_id, $2, $1, $4, $5, parent.version from receipt cross join parent
  )
  select app_id from receipt`;

export async function insertReply(store: Store, reply: AppReply): Promise<AppReceiptResult> {
  return writeReceipt(store, statement, kind, reply, [
    reply.commentId,
    await store.vault.seal(reply.personId, reply.text),
    charLength(reply.text),
  ]);
}
