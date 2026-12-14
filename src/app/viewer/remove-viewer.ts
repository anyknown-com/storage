import type { Store } from "../../store";
import { receiptOf } from "../receipt/receipt-of";
import type { AppReceiptResult } from "../receipt/types";
import { writeReceipt } from "../receipt/write-receipt";
import type { AppViewerChange } from "./types";

const kind = "app-viewer";

const statement = `with ${receiptOf(kind, "select id from app where person_id = $1 and id = $3 and not purge_pending")},
  removed as (
    delete from app_viewer where app_id = (select app_id from receipt) and email = lower($4)
  )
  select app_id from receipt`;

export function removeViewer(store: Store, change: AppViewerChange): Promise<AppReceiptResult> {
  return writeReceipt(store, statement, kind, change, [change.email]);
}
