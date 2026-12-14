import type { Store } from "../../store";
import { receiptOf } from "../receipt/receipt-of";
import { writeReceipt } from "../receipt/write-receipt";
import { slugHeldByOther } from "../slug-held";
import { slugHoldLength } from "../slug-hold-length";
import type { AppRename, AppRenameResult } from "./types";

const kind = "app-rename";

const statement = `with ${receiptOf(kind, "select id from app where person_id = $1 and id = $3 and not purge_pending")},
  old as (select slug from app where id = (select app_id from receipt)),
  moved as (
    update app set slug = $4, updated_at = now() where id = (select app_id from receipt)
  ),
  held as (
    insert into app_slug_hold (slug, person_id, held_until)
    select slug, $1, now() + ${slugHoldLength} from old where slug <> $4
    on conflict (slug) do update
      set person_id = excluded.person_id, held_until = excluded.held_until
  )
  select app_id from receipt`;

const held = `select ${slugHeldByOther("$1", "$2")} as held`;

const slugTaken = (error: unknown) =>
  error instanceof Error && error.message.includes("app_slug_key");

export async function renameApp(store: Store, rename: AppRename): Promise<AppRenameResult> {
  const [{ held: heldByOther }] = await store.query<{ held: boolean }>(held, [
    rename.slug,
    rename.personId,
  ]);

  if (heldByOther) return "taken";

  return writeReceipt(store, statement, kind, rename, [rename.slug]).catch((error: unknown) => {
    if (slugTaken(error)) return "taken";

    throw error;
  });
}
