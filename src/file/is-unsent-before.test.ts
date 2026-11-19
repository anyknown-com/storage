import { describe, expect, it } from "vitest";
import { ann, attach, database, newFile, storeFile } from "./fixture";
import { isUnsentBefore } from "./is-unsent-before";

const [id, memory] = [
  "00000000-0000-0000-0000-0000000000f1",
  "00000000-0000-0000-0000-0000000000d1",
];

const cutoff = new Date("2026-11-19T00:00:00Z");

describe("isUnsentBefore", () => {
  it("is true for a free file made before the cutoff until a memory links it", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    expect(await isUnsentBefore(query, cutoff, ann, id)).toBe(false);

    await query("update file set created_at = '2026-11-17T00:00:00Z' where id = $1", [id]);
    expect(await isUnsentBefore(query, cutoff, ann, id)).toBe(true);

    await attach(query, 1, []);
    await query(
      `insert into memory (person_id, id, read, title, source, scope_by, read_by, state, seq)
       values ($1, $2, 'search', '參考', 'person', 'person', 'person', 'live', 1)`,
      [ann, memory],
    );
    await query(
      "insert into memory_file (person_id, memory_id, file_id, kind) values ($1, $2, $3, 'reference')",
      [ann, memory, id],
    );
    expect(await isUnsentBefore(query, cutoff, ann, id)).toBe(false);
  });

  it("is false for a file sent with an input", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await query("update file set created_at = '2026-11-17T00:00:00Z' where id = $1", [id]);
    await attach(query, 1, [id]);

    expect(await isUnsentBefore(query, cutoff, ann, id)).toBe(false);
  });
});
