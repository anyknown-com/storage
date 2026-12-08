import { describe, expect, it } from "vitest";
import type { Query } from "../query";
import { ann, attach, bob, database, newFile, storeFile } from "./fixture";
import { readUnsentBefore } from "./read-unsent-before";

const ids = [1, 2, 3, 4, 5, 6].map((n) => `00000000-0000-0000-0000-0000000000f${n}`);
const memory = "00000000-0000-0000-0000-0000000000d1";
const cutoff = new Date("2026-11-19T00:00:00Z");

async function aged(query: Query, id: string, createdAt: string) {
  await query("update file set created_at = $2 where id = $1", [id, createdAt]);
}

async function linked(query: Query, id: string) {
  await query(
    `insert into memory (person_id, id, read, title, source, scope_by, read_by, state, seq)
     values ($1, $2, 'search', '參考', 'person', 'person', 'person', 'live', 1)`,
    [ann, memory],
  );
  await query(
    "insert into memory_file (person_id, memory_id, file_id, kind) values ($1, $2, $3, 'reference')",
    [ann, memory, id],
  );
}

describe("readUnsentBefore", () => {
  it("reads free files made before the cutoff, oldest first, up to the limit", async () => {
    const { query, store } = await database();
    const [oldest, older, young, sent, ofMemory, pending] = ids;

    for (const id of [oldest, young, sent, ofMemory, pending]) await storeFile(store, newFile(id));

    await storeFile(store, newFile(older, bob));
    await attach(query, [sent]);
    await linked(query, ofMemory);
    await query("update file set purge_pending = true where id = $1", [pending]);
    await aged(query, oldest, "2026-11-17T00:00:00Z");
    await aged(query, older, "2026-11-18T00:00:00Z");
    await aged(query, young, "2026-11-19T01:00:00Z");

    for (const id of [sent, ofMemory, pending]) await aged(query, id, "2026-11-17T00:00:00Z");

    expect(await readUnsentBefore(query, cutoff, 10)).toEqual([
      { personId: ann, id: oldest },
      { personId: bob, id: older },
    ]);
    expect(await readUnsentBefore(query, cutoff, 1)).toEqual([{ personId: ann, id: oldest }]);
  });

  it("skips the files of a person taking an import until the import ends", async () => {
    const { query, store } = await database();
    const [id] = ids;

    await storeFile(store, newFile(id));
    await aged(query, id, "2026-11-17T00:00:00Z");
    await query("update person set importing = true where id = $1", [ann]);

    expect(await readUnsentBefore(query, cutoff, 10)).toEqual([]);

    await query("update person set importing = false where id = $1", [ann]);

    expect(await readUnsentBefore(query, cutoff, 10)).toEqual([{ personId: ann, id }]);
  });
});
