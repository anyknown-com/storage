import type { Query } from "../../query";
import { receiptOf } from "../receipt/receipt-of";
import type { AppReceiptResult } from "../receipt/types";
import { writeReceipt } from "../receipt/write-receipt";
import type { AppViewerChange } from "./types";

const statement = `with ${receiptOf("app-viewer", "select id from app where person_id = $1 and id = $3 and not purge_pending")},
  added as (
    insert into app_viewer (app_id, email) select app_id, lower($4) from receipt
    on conflict (app_id, email) do nothing
  )
  select app_id from receipt`;

export function addViewer(query: Query, change: AppViewerChange): Promise<AppReceiptResult> {
  return writeReceipt(query, statement, change, [change.email]);
}
