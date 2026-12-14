import type { Store } from "../../store";
import { receiptOf } from "../receipt/receipt-of";
import type { AppReceiptResult } from "../receipt/types";
import { writeReceipt } from "../receipt/write-receipt";
import type { AppVisibilityChange } from "./types";

const kind = "app-visibility";

const statement = `with ${receiptOf(kind, "select id from app where person_id = $1 and id = $3 and not purge_pending")},
  moved as (
    update app set visibility = $4, updated_at = now(),
      shared_version = case when visibility = 'private' and $4 <> 'private' then version
        else shared_version end
    where id = (select app_id from receipt) and visibility is distinct from $4
    returning id, shared_version
  ),
  seen as (
    update app_version as v set shared_at = now() from moved as m
    where $4 <> 'private' and v.app_id = m.id and v.version = m.shared_version
  )
  select app_id from receipt`;

export function setVisibility(
  store: Store,
  change: AppVisibilityChange,
): Promise<AppReceiptResult> {
  return writeReceipt(store, statement, kind, change, [change.visibility]);
}
