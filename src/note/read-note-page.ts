import type { Store } from "../store";
import type { StoredNote } from "./note";

// Even 200,000 JSON-escaped control characters fit after sealing and base64 encoding.
export const notePageBudget = { rows: 32, bytes: 2 * 1024 * 1024 } as const;

type Body = Pick<StoredNote, "id" | "revision" | "body">;
type Candidate = Omit<Body, "body"> & { body: string | null };

export type NotePage = { notes: Body[]; nextCursor: string | null };

// All existing notes are live. Restrict the window to a keyset page and one lookahead;
// the wire carries no ciphertext after the first count or byte boundary.
const select = (after: boolean) => `with candidates as (
    select id, revision, body from note
    where person_id = $1${after ? " and id > $4" : ""}
    order by id limit ($2::int + 1)
  )
  select id, revision,
    case when row_number() over w <= $2 and sum(octet_length(body)) over w <= $3
      then body end as body
  from candidates window w as (order by id)
  order by id`;

export async function readNotePage(
  store: Store,
  personId: string,
  cursor?: string,
): Promise<NotePage> {
  const params = [personId, notePageBudget.rows, notePageBudget.bytes];

  if (cursor !== undefined) params.push(cursor);

  const rows = await store.query<Candidate>(select(cursor !== undefined), params);
  const notes: Body[] = [];

  for (const { id, revision, body } of rows) {
    if (body === null) {
      if (!notes.length) throw new Error("Note exceeds the page budget.");

      return { notes, nextCursor: notes[notes.length - 1].id };
    }

    const opened = await store.vault.open(personId, body);

    if (typeof opened !== "string") throw new Error("Invalid note text.");

    notes.push({ id, revision, body: opened });
  }

  return { notes, nextCursor: null };
}
