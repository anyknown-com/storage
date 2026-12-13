import { expect, it, vi } from "vitest";
import { UnknownDataKeyError } from "../seal/text";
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
    skipped: 0,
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

it("skips a broken token and non-text plaintext and keeps scanning without disclosing either", async () => {
  const store = await database();

  for (const n of [1, 2, 3]) await insertNote(store, { ...tripRow, id: idOf(n) });

  const update = "update note set body = $3 where person_id = $1 and id = $2";

  await store.query(update, [ann, idOf(1), "broken"]);
  await store.query(update, [ann, idOf(2), await store.vault.seal(ann, { private: true })]);

  const page = await readNotePage(store, ann);

  expect(page.skipped).toBe(2);
  expect(page.notes.map(({ id }) => id)).toEqual([idOf(3)]);
  expect(page.nextCursor).toBeNull();
});

it("scans an oversized body on its own and advances even when that entire page is unreadable", async () => {
  const store = await database();
  const body = "x".repeat(1_600_000);

  await insertNote(store, { ...tripRow, id: idOf(1) });
  await insertNote(store, { ...tripRow, id: idOf(2), body });
  await insertNote(store, { ...tripRow, id: idOf(3) });

  const first = await readNotePage(store, ann);
  const large = await readNotePage(store, ann, first.nextCursor!);

  expect(first.nextCursor).toBe(idOf(1));
  expect(large.notes).toHaveLength(1);
  expect(large.notes[0].body.length).toBe(body.length);
  expect(large.nextCursor).toBe(idOf(2));
  await store.query("update note set body = repeat('!', $3) where person_id = $1 and id = $2", [
    ann,
    idOf(2),
    notePageBudget.bytes + 1,
  ]);

  expect(await readNotePage(store, ann, idOf(1))).toEqual({
    notes: [],
    skipped: 1,
    nextCursor: idOf(2),
  });
  expect((await readNotePage(store, ann, idOf(2))).notes.map(({ id }) => id)).toEqual([idOf(3)]);
});

it("skips only a broken base64 payload or record-level authentication, not an absent data key", async () => {
  const store = await database();
  const update = "update note set body = $3 where person_id = $1 and id = $2";

  for (const n of [1, 2, 3]) await insertNote(store, { ...tripRow, id: idOf(n) });

  await store.query(update, [ann, idOf(1), "s1.1.A"]);
  await store.query(update, [ann, idOf(2), await store.vault.seal(bob, "wrong owner")]);

  const page = await readNotePage(store, ann);

  expect(page.skipped).toBe(2);
  expect(page.notes.map(({ id }) => id)).toEqual([idOf(3)]);
  await store.query(update, [ann, idOf(3), "s1.99.AA"]);
  await expect(readNotePage(store, ann)).rejects.toBeInstanceOf(UnknownDataKeyError);
});

it("rejects the page on key-load errors, including unwrap failures with the same name as bad ciphertext", async () => {
  const store = await database();

  for (const n of [1, 2]) await insertNote(store, { ...tripRow, id: idOf(n) });

  const open = vi.spyOn(store.vault, "open");

  for (const failure of [
    new Error("database unavailable"),
    Object.assign(new Error("ring key unavailable"), { name: "MissingRingKeyError" }),
    new DOMException("cannot unwrap", "OperationError"),
    new SyntaxError("invalid key configuration"),
  ]) {
    open.mockRejectedValueOnce(failure);
    await expect(readNotePage(store, ann)).rejects.toBe(failure);
    expect(open).toHaveBeenCalledTimes(1);
    open.mockClear();
  }
});

it("stops opening rows after the caller abandons the page", async () => {
  const store = await database();
  const stop = new AbortController();

  for (const n of [1, 2]) await insertNote(store, { ...tripRow, id: idOf(n) });

  const open = vi.spyOn(store.vault, "open").mockImplementationOnce(async () => {
    stop.abort();

    return "first";
  });

  await expect(readNotePage(store, ann, undefined, stop.signal)).rejects.toMatchObject({
    name: "AbortError",
  });
  expect(open).toHaveBeenCalledTimes(1);
});
