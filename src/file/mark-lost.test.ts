import { describe, expect, it } from "vitest";
import { ann, database, newFile, storeFile } from "./fixture";
import { markLost } from "./mark-lost";
import { readFile } from "./read-file";
import { readUnreportedLost } from "./read-unreported-lost";

const id = "00000000-0000-0000-0000-0000000000f1";

describe("markLost", () => {
  it("marks a row that still names the key once and queues its report", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));

    expect(await markLost(query, ann, id, newFile(id).key)).toBe(true);
    expect(await markLost(query, ann, id, newFile(id).key)).toBe(false);
    expect(await readUnreportedLost(query)).toEqual([
      { personId: ann, id, lostAt: expect.any(Date) },
    ]);
    expect(await readFile(store, ann, id)).toBeNull();
  });

  it("changes nothing for an old key", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));

    expect(await markLost(query, ann, id, `${ann}/${id}/attempt-0`)).toBe(false);
    expect(await readUnreportedLost(query)).toEqual([]);
  });

  it("changes nothing for a row that waits to be purged", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await query("update file set purge_pending = true where id = $1", [id]);

    expect(await markLost(query, ann, id, newFile(id).key)).toBe(false);
  });

  it("changes nothing for a row of a person whose account is being deleted", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await query("update person set deleting_at = now() where id = $1", [ann]);

    expect(await markLost(query, ann, id, newFile(id).key)).toBe(false);
    expect(await readUnreportedLost(query)).toEqual([]);
  });

  it("changes nothing for a row of a person who is importing, and marks it once the import ends", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await query("update person set importing = true where id = $1", [ann]);

    expect(await markLost(query, ann, id, newFile(id).key)).toBe(false);
    expect(await query("select lost_at from file where id = $1", [id])).toEqual([
      { lost_at: null },
    ]);

    await query("update person set importing = false where id = $1", [ann]);

    expect(await markLost(query, ann, id, newFile(id).key)).toBe(true);
  });
});
