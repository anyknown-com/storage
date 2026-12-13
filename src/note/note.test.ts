import { describe, expect, it } from "vitest";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { deleteNote } from "./delete-note";
import { ann, bob, database, trip, tripRow } from "./fixture";
import { insertNote } from "./insert-note";
import { readNote } from "./read-note";
import { readNoteChanges } from "./read-note-changes";
import { readNotes } from "./read-notes";
import { setNote } from "./set-note";

const add = (store: Store, title: string) =>
  insertNote(store, { personId: ann, id: crypto.randomUUID(), title, body: "" });

const titlesOf = (notes: { title: string }[]) => notes.map(({ title }) => title);

describe("note", () => {
  it("creates a note with sealed text and reads it back", async () => {
    const store = await database();
    const created = await insertNote(store, tripRow);

    const stored = {
      id: trip,
      title: "Kyoto trip",
      preview: "# Plan\n- [ ] Book the hotel",
      body: "# Plan\n- [ ] Book the hotel",
      tag: "travel",
      pinned: false,
      access: "private",
      aiEditedAt: null,
      aiSeq: null,
      revision: expect.any(String),
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    };

    expect(created).toEqual(stored);
    expect(await readNote(store, ann, trip)).toEqual(stored);
    await expectSealed(store.query, "note");
  });

  it("lists pinned notes first, then the newest, without the text", async () => {
    const store = await database();
    const first = await add(store, "first");
    const second = await add(store, "second");

    await add(store, "third");
    await setNote(store, ann, first.id, first.revision, { pinned: true });

    const listed = await readNotes(store, ann);

    expect(titlesOf(listed)).toEqual(["first", "third", "second"]);
    expect(listed[0]).not.toHaveProperty("body");

    await setNote(store, ann, second.id, second.revision, { title: "second, edited" });

    expect(titlesOf(await readNotes(store, ann))).toEqual(["first", "second, edited", "third"]);
  });

  it("changes the revision and the preview at each save and refuses a stale revision", async () => {
    const store = await database();
    const { revision } = await insertNote(store, tripRow);
    const body = "x".repeat(130);

    const saved = await setNote(store, ann, trip, revision, { body, tag: null, access: "read" });

    expect(saved).toMatchObject({ body, preview: "x".repeat(120), tag: null, access: "read" });
    expect(saved?.revision).not.toBe(revision);
    expect(await setNote(store, ann, trip, revision, { title: "Late" })).toBeNull();
    expect(await readNote(store, ann, trip)).toMatchObject({ title: "Kyoto trip" });
  });

  it("keeps the text before an AI write", async () => {
    const store = await database();
    const { revision } = await insertNote(store, tripRow);

    const written = await setNote(store, ann, trip, revision, { body: "Done" }, { seq: 7 });

    expect(written).toMatchObject({ body: "Done", aiSeq: 7, aiEditedAt: expect.any(Date) });
    expect(await readNoteChanges(store, ann, trip)).toEqual([
      {
        id: expect.any(String),
        seq: 7,
        titleBefore: "Kyoto trip",
        bodyBefore: "# Plan\n- [ ] Book the hotel",
        madeAt: expect.any(Date),
      },
    ]);
    await expectSealed(store.query, "note_change");
  });

  it("keeps the 20 newest AI changes of a note", async () => {
    const store = await database();
    let { revision } = await insertNote(store, { ...tripRow, body: "0" });

    for (let step = 1; step <= 21; step++) {
      const saved = await setNote(store, ann, trip, revision, { body: `${step}` }, { seq: step });

      revision = saved?.revision ?? revision;
    }

    const changes = await readNoteChanges(store, ann, trip);

    expect(changes).toHaveLength(20);
    expect(changes.map(({ bodyBefore }) => bodyBefore).slice(0, 2)).toEqual(["20", "19"]);
    expect(changes.at(-1)?.bodyBefore).toBe("1");
  });

  it("keeps a note away from another person", async () => {
    const store = await database();
    const { revision } = await insertNote(store, tripRow);

    expect(await readNote(store, bob, trip)).toBeNull();
    expect(await readNotes(store, bob)).toEqual([]);
    expect(await setNote(store, bob, trip, revision, { title: "Mine" })).toBeNull();
    expect(await deleteNote(store, bob, trip, revision)).toBe(false);
    expect(await readNote(store, ann, trip)).toMatchObject({ title: "Kyoto trip" });
  });

  it("preserves a newer note and its history on stale delete, and trashes the current revision", async () => {
    const store = await database();
    const { revision } = await insertNote(store, tripRow);

    const saved = await setNote(store, ann, trip, revision, { body: "Done" }, { seq: null });

    expect(await deleteNote(store, ann, trip, revision)).toBe(false);
    expect(await readNote(store, ann, trip)).toMatchObject({
      body: "Done",
      revision: saved!.revision,
    });
    expect(await readNoteChanges(store, ann, trip)).toHaveLength(1);

    expect(await deleteNote(store, ann, trip, saved!.revision)).toBe(true);
    expect(await readNote(store, ann, trip)).toBeNull();
    expect(await readNoteChanges(store, ann, trip)).toEqual([]);
    expect(await store.query("select id from note_change")).toHaveLength(1);
  });
});
