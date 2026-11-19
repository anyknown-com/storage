import type { Query } from "../../query";
import { receiptOf } from "../receipt/receipt-of";
import { writeReceipt } from "../receipt/write-receipt";
import type { AppRename, AppRenameResult } from "./types";

const statement = `with ${receiptOf("app-rename", "select id from app where person_id = $1 and id = $3")},
  moved as (
    update app set slug = $4, updated_at = now() where id = (select app_id from receipt)
  )
  select app_id from receipt`;

const slugTaken = (error: unknown) =>
  error instanceof Error && error.message.includes("app_slug_key");

export function renameApp(query: Query, rename: AppRename): Promise<AppRenameResult> {
  return writeReceipt(query, statement, rename, [rename.slug]).catch((error: unknown) => {
    if (slugTaken(error)) return "taken";

    throw error;
  });
}
