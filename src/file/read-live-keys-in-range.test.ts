import { describe, expect, it } from "vitest";
import { ann, database, newFile, storeFile } from "./fixture";
import { markLost } from "./mark-lost";
import { readLiveKeysInRange } from "./read-live-keys-in-range";

const [upper, lower, lost, purging] = [
  "00000000-0000-0000-0000-0000000000f1",
  "00000000-0000-0000-0000-0000000000f2",
  "00000000-0000-0000-0000-0000000000f3",
  "00000000-0000-0000-0000-0000000000f4",
];

const keyed = (id: string, key: string) => ({ ...newFile(id), key });

describe("readLiveKeysInRange", () => {
  it("answers the live files after a key through a key in byte order", async () => {
    const { query, store } = await database();

    await storeFile(store, keyed(upper, "B"));
    await storeFile(store, keyed(lower, "a"));
    await storeFile(store, keyed(lost, "C"));
    await storeFile(store, keyed(purging, "D"));
    await markLost(query, ann, lost, "C");
    await query("update file set purge_pending = true where id = $1", [purging]);

    expect(await readLiveKeysInRange(query, "", null)).toEqual([
      { personId: ann, id: upper, key: "B" },
      { personId: ann, id: lower, key: "a" },
    ]);
    expect(await readLiveKeysInRange(query, "B", "a")).toEqual([
      { personId: ann, id: lower, key: "a" },
    ]);
    expect(await readLiveKeysInRange(query, "", "B")).toEqual([
      { personId: ann, id: upper, key: "B" },
    ]);
  });
});
