import type { Query } from "../../query";
import { receiptOf } from "../receipt/receipt-of";
import type { AppReceiptResult } from "../receipt/types";
import { writeReceipt } from "../receipt/write-receipt";
import type { AppVisibilityChange } from "./types";

const statement = `with ${receiptOf("app-visibility", "select id from app where person_id = $1 and id = $3 and not purge_pending")},
  moved as (
    update app set visibility = $4, updated_at = now(),
      shared_version = case when visibility = 'private' and $4 <> 'private' then version
        else shared_version end
    where id = (select app_id from receipt) and visibility is distinct from $4
  )
  select app_id from receipt`;

export function setVisibility(
  query: Query,
  change: AppVisibilityChange,
): Promise<AppReceiptResult> {
  return writeReceipt(query, statement, change, [change.visibility]);
}
