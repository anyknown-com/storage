import { expect, it } from "vitest";
import { migrate } from "../../src/migrate";
import { insertNote, setNoteWithReceipt } from "../../src/note";
import { gate } from "../../src/purge/person/gate";
import type { Query } from "../../src/query";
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
    const locked = gate();
    const release = gate();
    const [{ pid }] = await second.query<{ pid: number }>("select pg_backend_pid() as pid");

    // The first save holds the note's row lock after it finds no receipt.
    const holding: Query = async <Row>(sql: string, params?: unknown[]) => {
      const rows = await first.query<Row>(sql, params);

      if (sql.startsWith("select base_rev")) {
        locked.open();
        await release.passed;
      }

      return rows;
    };

    const initial = setNoteWithReceipt(
      { ...store, query: holding },
      person,
      note,
      base.revision,
      edit,
      operation,
    );

    await Promise.race([locked.passed, initial]);

    const replay = setNoteWithReceipt(
      { ...store, query: second.query },
      person,
      note,
      base.revision,
      edit,
      operation,
    );

    const results = Promise.allSettled([initial, replay]);

    try {
      await expect
        .poll(
          async () => {
            const [{ blocked }] = await first.query<{ blocked: boolean }>(
              "select pg_backend_pid() = any(pg_blocking_pids($1)) as blocked",
              [pid],
            );

            return blocked;
          },
          { timeout: 4000 },
        )
        .toBe(true);
    } finally {
      release.open();
      await results;
    }

    const saved = await initial;

    const [{ revision }] = await second.query<{ revision: string }>(
      "select revision from note where id = $1",
      [note],
    );

    expect(saved).toMatchObject({ kind: "saved", revision, value: { body: "After" } });
    expect(await replay).toMatchObject({ kind: "replayed", revision, value: { body: "After" } });
    expect(
      await first.query("select operation_id from note_save_receipt where note_id = $1", [note]),
    ).toEqual([{ operation_id: operation }]);
  } finally {
    await first.close();
    await second.close();
    cluster.close();
  }
});
