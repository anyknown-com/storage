import { NotATokenError } from "../seal/text";
import { TextDecodeError } from "../seal/text/open-text";
import type { Store } from "../store";
import type { StoredNote } from "./note";

// Even 200,000 JSON-escaped control characters fit after sealing and base64 encoding.
export const notePageBudget = { rows: 32, bytes: 2 * 1024 * 1024 } as const;

type Body = Pick<StoredNote, "id" | "revision" | "body">;
type Candidate = Omit<Body, "body"> & { body: string | null };

export type NotePage = { notes: Body[]; skipped: number; nextCursor: string | null };

// Restrict the window to a keyset page and one lookahead;
// return the first body even if it exceeds the budget so that the cursor always advances.
const select = (after: boolean) => `with candidates as (
    select id, revision, body from note
    where person_id = $1 and trashed_at is null${after ? " and id > $4" : ""}
    order by id limit ($2::int + 1)
  )
  select id, revision,
    case when row_number() over w = 1
      or (row_number() over w <= $2 and sum(octet_length(body)) over w <= $3)
      then body end as body
  from candidates window w as (order by id)
  order by id`;

export async function readNotePage(
  store: Store,
  personId: string,
  cursor?: string,
  signal?: Pick<AbortSignal, "throwIfAborted">,
): Promise<NotePage> {
  const params = [personId, notePageBudget.rows, notePageBudget.bytes];

  if (cursor !== undefined) params.push(cursor);

  signal?.throwIfAborted();

  const rows = await store.query<Candidate>(select(cursor !== undefined), params);
  const notes: Body[] = [];
  let scanned: string | null = null;
  let skipped = 0;

  for (const { id, revision, body } of rows) {
    signal?.throwIfAborted();

    if (body === null) return { notes, skipped, nextCursor: scanned };

    scanned = id;

    const opened = await store.vault.open(personId, body).catch((error: unknown) => {
      if (error instanceof NotATokenError || error instanceof TextDecodeError) return null;

      throw error;
    });

    if (typeof opened === "string") notes.push({ id, revision, body: opened });
    else skipped++;
  }

  return { notes, skipped, nextCursor: null };
}
