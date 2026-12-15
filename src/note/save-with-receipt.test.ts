import { expect, it } from "vitest";
import { ann, bob, database, trip, tripRow } from "./fixture";
import { insertNote } from "./insert-note";
import { saveReceiptLimit, setNoteWithReceipt } from "./save-with-receipt";
import { setNote } from "./set-note";

it("replays one committed revision without applying it again or borrowing another operation's receipt", async () => {
  const store = await database();
  const base = await insertNote(store, tripRow);
  const op = crypto.randomUUID();
  const edit = { title: "Saved", body: "Original reply was lost", tag: null };
  const saved = await setNoteWithReceipt(store, ann, trip, base.revision, edit, op);

  expect(saved).toMatchObject({ kind: "saved", value: { title: "Saved", tag: null } });

  if (saved.kind !== "saved") throw new Error("Expected one committed save.");

  expect(
    await setNoteWithReceipt(store, ann, trip, base.revision, { ...edit, body: "different" }, op),
  ).toEqual({ kind: "invalid" });
  expect(await setNoteWithReceipt(store, bob, trip, base.revision, edit, op)).toEqual({
    kind: "missing",
  });

  const later = await setNote(store, ann, trip, saved.revision, { body: "Another Mac's text" });

  expect(await setNoteWithReceipt(store, ann, trip, base.revision, edit, op)).toMatchObject({
    kind: "replayed",
    revision: saved.revision,
    value: { revision: later?.revision, body: "Another Mac's text" },
  });
});

it("drops expired and over-cap receipts without treating their replay as saved", async () => {
  const store = await database();
  const base = await insertNote(store, tripRow);
  const expired = crypto.randomUUID();
  const edit = { body: "Sent before disconnect" };
  const first = await setNoteWithReceipt(store, ann, trip, base.revision, edit, expired);

  if (first.kind !== "saved") throw new Error("Expected one committed save.");

  await store.query(
    "update note_save_receipt set made_at = now() - interval '91 days' where operation_id = $1",
    [expired],
  );
  await store.query(
    `insert into note_save_receipt (person_id, note_id, operation_id, base_rev, result_rev, request_seal, made_at)
    select $1, $2, gen_random_uuid(), $3, $4, 'fixture', now() - interval '1 day' from generate_series(1, $5::int)`,
    [ann, trip, base.revision, first.revision, saveReceiptLimit],
  );

  expect(await setNoteWithReceipt(store, ann, trip, base.revision, edit, expired)).toMatchObject({
    kind: "stale",
    value: { revision: first.revision },
  });
  const latest = crypto.randomUUID();

  expect(
    await setNoteWithReceipt(store, ann, trip, first.revision, { body: "New text" }, latest),
  ).toMatchObject({ kind: "saved" });
  expect(
    await store.query(
      "select count(*)::int as count from note_save_receipt where person_id = $1 and note_id = $2",
      [ann, trip],
    ),
  ).toEqual([{ count: saveReceiptLimit }]);
  expect(
    await store.query("select operation_id from note_save_receipt where operation_id in ($1, $2)", [
      expired,
      latest,
    ]),
  ).toEqual([{ operation_id: latest }]);
  await store.query("delete from note where person_id = $1 and id = $2", [ann, trip]);
  expect(
    await store.query("select operation_id from note_save_receipt where person_id = $1", [ann]),
  ).toEqual([]);
});
