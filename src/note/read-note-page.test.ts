import { expect, it, vi } from "vitest";
import { ann, bob, database, trip, tripRow } from "./fixture";
import { insertNote } from "./insert-note";
import { notePageBudget, readNotePage } from "./read-note-page";

const idOf = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

it("opens only the owner's bodies in id order, never title, preview, tag or another person's body", async () => {
  const store = await database();

  await insertNote(store, { ...tripRow, personId: bob, body: "Other person" });
  await insertNote(store, { ...tripRow, personId: bob, id: idOf(2), body: "Hidden" });
  const mine = await insertNote(store, tripRow);
  const open = vi.spyOn(store.vault, "open");

  expect(await readNotePage(store, ann)).toEqual({
    notes: [{ id: trip, revision: mine.revision, body: tripRow.body }],
    nextCursor: null,
  });
  expect(open).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledWith(ann, expect.not.stringContaining(tripRow.body));
});

it("resumes after the last scanned id even when it has been deleted", async () => {
  const store = await database();

  for (let n = notePageBudget.rows + 1; n > 0; n--) {
    await insertNote(store, { ...tripRow, id: idOf(n) });
  }

  const first = await readNotePage(store, ann);
  const cursor = idOf(notePageBudget.rows);

  expect(first.notes).toHaveLength(notePageBudget.rows);
  expect(first.nextCursor).toBe(cursor);
  await store.query("delete from note where person_id = $1 and id = $2", [ann, cursor]);

  const last = await readNotePage(store, ann, cursor);

  expect(last.notes.map(({ id }) => id)).toEqual([idOf(notePageBudget.rows + 1)]);
  expect(last.nextCursor).toBeNull();
});

it("fits one maximum escaped note, but never opens or transfers the body over the page budget", async () => {
  const store = await database();
  const body = "\u0000".repeat(200_000);

  await insertNote(store, { ...tripRow, id: idOf(1), body });
  await insertNote(store, { ...tripRow, id: idOf(2), body });
  const query = vi.spyOn(store, "query");
  const open = vi.spyOn(store.vault, "open");
  const first = await readNotePage(store, ann);

  expect(first.notes.map(({ id }) => id)).toEqual([idOf(1)]);
  expect(first.notes[0].body.length).toBe(body.length);
  expect(first.nextCursor).toBe(idOf(1));
  expect(await query.mock.results[0].value).toMatchObject([
    { id: idOf(1) },
    { id: idOf(2), body: null },
  ]);
  expect(open).toHaveBeenCalledTimes(1);
  expect((await readNotePage(store, ann, idOf(1))).nextCursor).toBeNull();
});

it("does not report a corrupt body as an exhausted page", async () => {
  const store = await database();

  await insertNote(store, tripRow);
  await store.query("update note set body = 'broken' where person_id = $1", [ann]);
  await expect(readNotePage(store, ann)).rejects.toThrow("not sealed text");
});
