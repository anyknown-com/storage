import type { Store } from "../store";
import { columns as rowColumns } from "../thread/row";
import { columns, type AppChange, type AppRow, type AppShare, type AppVisibility } from "./app";
import { appBody } from "./app-body";
import { liveOwner } from "./live-owner";
import { writeApp } from "./write-app";

type Audience = { visibility: AppVisibility; viewers: string[] };

export type ConfirmShare = AppShare &
  Audience & {
    base: Audience & { sharedVersion: number | null };
  };

export type ConfirmShareResult = AppChange | "stale" | "private" | "audience";

const lock = `with owner as (${liveOwner})
  select a.version, a.visibility, a.shared_version as "sharedVersion", a.taken_down_at as "takenDownAt"
  from app as a where a.person_id = (select id from owner) and a.id = $2 and not a.purge_pending
  for update of a`;

const submit = `with moved as (
    update app set visibility = $3, shared_version = $4, updated_at = now()
    where person_id = $1 and id = $2
    returning ${columns}
  ),
  seen as (
    update app_version set shared_at = now() where app_id = (select id from moved) and version = $4
    returning note
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, model, body)
    select $1, thread_next_seq($1), $6, 'app', $7, $8, $9, ${appBody("m", {
      version: "$4::int",
      note: "s.note",
      shared: "$4::int",
      by: "$5::text",
    })}
    from moved as m cross join seen as s
    returning ${rowColumns}
  )
  select i.*, to_jsonb(m) as app from inserted as i cross join moved as m`;

type Head = Pick<ConfirmShare, "visibility" | "version"> & {
  sharedVersion: number | null;
  takenDownAt: Date | null;
};

export function audienceEmails(emails: string[]): string[] {
  return [...new Set(emails.map((email) => email.trim().toLowerCase()))].toSorted();
}

export function shareMatches(
  share: ConfirmShare,
  app: Omit<Head, "takenDownAt">,
  emails: string[],
) {
  const { base } = share;
  const known = audienceEmails(emails);
  const expected = audienceEmails(base.viewers);

  return (
    (share.version === app.version || share.version === base.sharedVersion) &&
    app.sharedVersion === base.sharedVersion &&
    app.visibility === base.visibility &&
    known.length === expected.length &&
    known.every((email, index) => email === expected[index])
  );
}

type ShareReceipt = { kind: string; matches: boolean };

function receiptOutcome({ kind, matches }: ShareReceipt): "known" | "stale" | null {
  if (!matches) return null;
  if (kind === "app-share-stale") return "stale";

  return kind === "app-share" ? "known" : null;
}

async function apply(store: Store, share: ConfirmShare, row: AppRow): Promise<ConfirmShareResult> {
  const { personId, frameId, appId, version, visibility, by } = share;
  const { query } = store;
  const [app] = await query<Head>(lock, [personId, appId]);

  if (!app) return null;

  const [receipt] = await query<ShareReceipt>(
    "select kind, app_id = $3 as matches from app_receipt where person_id = $1 and frame_id = $2",
    [personId, frameId, appId],
  );

  if (receipt) return receiptOutcome(receipt);
  if (app.takenDownAt !== null && visibility !== "private") return null;

  const held = await query<{ email: string }>("select email from app_viewer where app_id = $1", [
    appId,
  ]);

  const matches = shareMatches(
    share,
    app,
    held.map(({ email }) => email),
  );

  const [written] = await query(
    `insert into app_receipt (person_id, frame_id, kind, app_id)
     values ($1, $2, $4, $3) on conflict (person_id, frame_id) do nothing returning app_id`,
    [personId, frameId, appId, matches ? "app-share" : "app-share-stale"],
  );

  if (!written) return null;
  if (!matches) return "stale";

  const viewers = audienceEmails(share.viewers);

  await query("delete from app_viewer where app_id = $1 and not (email = any($2::text[]))", [
    appId,
    viewers,
  ]);
  await query(
    `insert into app_viewer (app_id, email) select $1, unnest($2::text[])
     on conflict (app_id, email) do nothing`,
    [appId, viewers],
  );

  if (visibility === "private") {
    await query(
      "update app set visibility = 'private', shared_version = null, updated_at = now() where id = $1",
      [appId],
    );

    return "private";
  }

  if (version === app.sharedVersion) {
    await query("update app set visibility = $2, updated_at = now() where id = $1", [
      appId,
      visibility,
    ]);

    return "audience";
  }

  const changed = await writeApp(store, personId, submit, [
    personId,
    appId,
    visibility,
    version,
    by,
    row.id,
    row.itemId ?? null,
    row.runId ?? null,
    row.model ?? null,
  ]);

  if (!changed) throw new Error("Missing confirmed app version.");

  return changed;
}

export async function confirmShare(
  store: Store,
  share: ConfirmShare,
  row: AppRow,
): Promise<ConfirmShareResult> {
  await store.query("begin");

  try {
    const result = await apply(store, share, row);

    await store.query("commit");

    return result;
  } catch (error) {
    await store.query("rollback");

    throw error;
  }
}
