import { expect, it } from "vitest";
import { actAs, appRole, withLoopRoles } from "../move/loop-roles";
import { purgePerson } from "../purge/person/purge-person";
import type { Store } from "../store";
import { deleteNote, moveNoteToTrash } from "./delete-note";
import { ann, bob, database, trip, tripRow } from "./fixture";
import { insertNote, NoteExistsError } from "./insert-note";
import { readNote } from "./read-note";
import { readNoteChanges } from "./read-note-changes";
import { readNotePage } from "./read-note-page";
import { readNotes } from "./read-notes";
import { setNote } from "./set-note";
import {
  dropExpiredNotes,
  isTrashed,
  permanentlyDeleteNote,
  readNoteTrash,
  restoreNote,
} from "./trash";

async function moved(store: Store) {
  const { revision } = await insertNote(store, tripRow);
  const saved = await setNote(store, ann, trip, revision, { body: "Latest" }, { seq: 7 });

  const movedRevision = await moveNoteToTrash(store, ann, trip, saved!.revision);

  const [entry] = await readNoteTrash(store, ann);

  expect(movedRevision).toBe(entry.revision);

  return { entry, saved: saved! };
}

it("keeps trash private, prevents resurrection by add, and restores the exact note and history with new revisions", async () => {
  const store = await database();

  await withLoopRoles(store.query);
  await actAs(store.query, appRole);

  const { entry, saved } = await moved(store);

  expect(entry.revision).not.toBe(saved.revision);
  expect(entry).not.toHaveProperty("body");
  expect(entry.expiresAt.getTime() - entry.trashedAt.getTime()).toBe(30 * 86_400_000);
  expect(await readNoteTrash(store, bob)).toEqual([]);
  expect(await readNote(store, ann, trip)).toBeNull();
  expect(await readNotes(store, ann)).toEqual([]);
  expect((await readNotePage(store, ann)).notes).toEqual([]);
  expect(await readNoteChanges(store, ann, trip)).toEqual([]);
  expect(await setNote(store, ann, trip, entry.revision, { body: "No" })).toBeNull();
  await expect(insertNote(store, tripRow)).rejects.toThrow(NoteExistsError);
  expect(await restoreNote(store, bob, trip, entry.revision)).toBeNull();
  expect(await restoreNote(store, ann, trip, saved.revision)).toBeNull();
  expect(await permanentlyDeleteNote(store, ann, trip, saved.revision)).toBe(false);

  const restored = await restoreNote(store, ann, trip, entry.revision);

  expect(restored).toMatchObject({
    id: trip,
    body: "Latest",
    aiSeq: 7,
    createdAt: saved.createdAt,
  });
  expect(restored?.revision).not.toBe(saved.revision);
  expect(restored?.revision).not.toBe(entry.revision);
  expect(await permanentlyDeleteNote(store, ann, trip, restored!.revision)).toBe(false);
  expect(await deleteNote(store, ann, trip, saved.revision)).toBe(false);
  expect(await readNoteTrash(store, ann)).toEqual([]);
  expect(await readNoteChanges(store, ann, trip)).toMatchObject([
    { seq: 7, bodyBefore: tripRow.body },
  ]);
});

it("permanently deletes only the current owner trash generation and cascades its history", async () => {
  const store = await database();
  const { entry } = await moved(store);
  const restored = await restoreNote(store, ann, trip, entry.revision);

  await deleteNote(store, ann, trip, restored!.revision);

  const [current] = await readNoteTrash(store, ann);

  expect(await permanentlyDeleteNote(store, bob, trip, current.revision)).toBe(false);
  expect(await permanentlyDeleteNote(store, ann, trip, entry.revision)).toBe(false);
  expect(await permanentlyDeleteNote(store, ann, trip, current.revision)).toBe(true);
  expect(await store.query("select id from note_change")).toEqual([]);
  expect(await store.query("select id from note")).toEqual([]);
});

it("stops offering restore at 30 days and sweeps only expired rows", async () => {
  const store = await database();
  const { entry } = await moved(store);
  const other = await insertNote(store, { ...tripRow, personId: bob });

  await deleteNote(store, bob, trip, other.revision);
  await store.query(
    "update note set trashed_at = now() - interval '720 hours' where person_id = $1",
    [ann],
  );
  expect(await isTrashed(store, ann, trip)).toBe(false);
  expect(await restoreNote(store, ann, trip, entry.revision)).toBeNull();
  expect(await readNoteTrash(store, ann)).toEqual([]);
  await dropExpiredNotes(store.query);
  expect(await store.query("select person_id from note")).toEqual([{ person_id: bob }]);
  expect(await store.query("select id from note_change")).toEqual([]);
});

it("purges a person's trash and history without touching a different owner", async () => {
  const store = await database();

  await moved(store);
  await insertNote(store, { ...tripRow, personId: bob });
  await purgePerson(store.query, ann);
  expect(await store.query("select person_id from note")).toEqual([{ person_id: bob }]);
  expect(await store.query("select id from note_change")).toEqual([]);
});
