import type { Store } from "../../store";
import { receiptOf } from "../receipt/receipt-of";
import type { AppReceiptResult } from "../receipt/types";
import { writeReceipt } from "../receipt/write-receipt";
import type { AppResolution } from "./types";

const statement = `with ${receiptOf(
  "app-resolve",
  `select c.id from app_comment as c join app as a on a.id = c.app_id
    where a.person_id = $1 and c.app_id = $3 and c.id = $4 and not a.purge_pending`,
)},
  resolved as (
    update app_comment set resolved_at = case when $5 then coalesce(resolved_at, now()) end,
      fixed_in_version = case when $5 then fixed_in_version end
    where app_id = (select app_id from receipt) and id = $4
  )
  select app_id from receipt`;

export function resolveComment(store: Store, change: AppResolution): Promise<AppReceiptResult> {
  return writeReceipt(store, statement, change, [change.commentId, change.resolved]);
}
