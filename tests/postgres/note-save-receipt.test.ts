import { expect, it } from "vitest";
import { migrate } from "../../src/migrate";
import { insertNote, setNoteWithReceipt } from "../../src/note";
import { testStore } from "../../src/seal/test-store";
import { startCluster } from "./cluster";

it("two connections racing one note save observe a single committed result", async () => {
  const cluster = startCluster();
  const first = await cluster.connect();
  const second = await cluster.connect();

  try {
    await migrate(first.query);
    const person = crypto.randomUUID();
    const note = crypto.randomUUID();
    const operation = crypto.randomUUID();

    await first.query("insert into person (id, email) values ($1, 'note@example.invalid')", [
      person,
    ]);
    const store = await testStore(first.query);

    const base = await insertNote(store, {
      personId: person,
      id: note,
      title: "Note",
      body: "Before",
    });

    const edit = { body: "After" };

    const results = await Promise.all([
      setNoteWithReceipt(store, person, note, base.revision, edit, operation),
      setNoteWithReceipt(
        { ...store, query: second.query },
        person,
        note,
        base.revision,
        edit,
        operation,
      ),
    ]);

    expect(results.map(({ kind }) => kind).toSorted()).toEqual(["replayed", "saved"]);
    expect(results[0]).toMatchObject({ value: { body: "After" } });
    expect(results[0]).toMatchObject({
      revision: await second
        .query<{ revision: string }>("select revision from note where id = $1", [note])
        .then(([row]) => row.revision),
    });
    const revisions = results.map((result) => ("revision" in result ? result.revision : null));

    expect(revisions[0]).toBe(revisions[1]);
    expect(
      await first.query("select operation_id from note_save_receipt where note_id = $1", [note]),
    ).toEqual([{ operation_id: operation }]);
  } finally {
    await first.close();
    await second.close();
    cluster.close();
  }
});
