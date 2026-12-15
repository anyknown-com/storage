import { inTransaction } from "../move/in-transaction";
import type { Store } from "../store";
import type { NoteEdit, StoredNote } from "./note";
import { readNote } from "./read-note";
import { setNote } from "./set-note";

export const saveReceiptLimit = 4096;
const expiresBefore = "now() - interval '90 days'";
const byNote = "person_id = $1 and note_id = $2";

export type NoteSaveResult =
  | { kind: "saved" | "replayed"; revision: string; value: StoredNote }
  | { kind: "stale"; value: StoredNote }
  | { kind: "missing" | "invalid" };

type Receipt = { baseRev: string; resultRev: string; requestSeal: string };

async function digestOf({ title, body, tag, pinned, access }: NoteEdit): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ title, body, tag, pinned, access }));
  const digest = await crypto.subtle.digest("SHA-256", bytes);

  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function setNoteWithReceipt(
  store: Store,
  personId: string,
  noteId: string,
  baseRev: string,
  edit: NoteEdit,
  operationId: string,
): Promise<NoteSaveResult> {
  const requestDigest = await digestOf(edit);
  const key = [personId, noteId];
  const { query, vault } = store;

  return inTransaction(query, async () => {
    // An edit, a replay, and a trash/restore of the same note see the same row lock.
    const [head] = await query<{ revision: string }>(
      "select revision from note where person_id = $1 and id = $2 and trashed_at is null for update",
      key,
    );

    if (!head) return { kind: "missing" };

    const revision = baseRev.toLowerCase();

    const [receipt] = await query<Receipt>(
      `select base_rev as "baseRev", result_rev as "resultRev", request_seal as "requestSeal"
       from note_save_receipt where ${byNote} and operation_id = $3 and made_at >= ${expiresBefore}`,
      [...key, operationId],
    );

    if (receipt) {
      if (
        receipt.baseRev !== revision ||
        (await vault.open(personId, receipt.requestSeal)) !== requestDigest
      )
        return { kind: "invalid" };

      const value = await readNote(store, personId, noteId);

      return value ? { kind: "replayed", revision: receipt.resultRev, value } : { kind: "missing" };
    }

    if (head.revision !== revision) {
      const value = await readNote(store, personId, noteId);

      return value ? { kind: "stale", value } : { kind: "missing" };
    }

    const value = await setNote(store, personId, noteId, revision, edit);

    if (!value) throw new Error("A locked note did not save.");

    await query(
      `delete from note_save_receipt where ${byNote} and made_at < ${expiresBefore}`,
      key,
    );
    const requestSeal = await vault.seal(personId, requestDigest);

    await query(
      `insert into note_save_receipt (person_id, note_id, operation_id, base_rev, result_rev, request_seal)
       values ($1, $2, $3, $4, $5, $6)`,
      [...key, operationId, revision, value.revision, requestSeal],
    );

    await query(
      `delete from note_save_receipt where ${byNote} and operation_id in (
         select operation_id from note_save_receipt where ${byNote}
         order by made_at desc, operation_id desc offset $3
       )`,
      [...key, saveReceiptLimit],
    );

    return { kind: "saved", revision: value.revision, value };
  });
}
