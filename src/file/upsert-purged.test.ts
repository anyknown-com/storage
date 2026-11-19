import { describe, expect, it } from "vitest";
import { ann, database, newFile, storeFile } from "./fixture";
import { upsertPurged } from "./upsert-purged";

const id = "00000000-0000-0000-0000-0000000000f1";
const known = "00000000-0000-0000-0000-0000000000f2";

const markers = `select id, key, purge_pending as "purgePending", purged_at is not null as purged
  from file order by id`;

describe("upsertPurged", () => {
  it("makes a marker for an unknown id and scrubs a known one", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(known));
    await upsertPurged(query, ann, id);
    await upsertPurged(query, ann, known);

    expect(await query(markers)).toEqual([
      { id, key: null, purgePending: true, purged: true },
      { id: known, key: null, purgePending: true, purged: true },
    ]);
  });
});
