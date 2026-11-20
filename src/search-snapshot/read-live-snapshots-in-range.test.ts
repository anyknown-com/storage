import { describe, expect, it } from "vitest";
import { ann, database, keyOf, staged } from "./fixture";
import { readExportGate } from "./read-export-gate";
import { readLiveSnapshotsInRange } from "./read-live-snapshots-in-range";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("readLiveSnapshotsInRange", () => {
  it("answers the live snapshot after a key through a key in byte order", async () => {
    const query = await database();
    const live = await staged(query, 1);

    await swapSearchSnapshot(query, live, await readExportGate(query, ann));
    await staged(query, 2);

    expect(await readLiveSnapshotsInRange(query, "", null)).toEqual([
      { personId: ann, key: keyOf(1) },
    ]);
    expect(await readLiveSnapshotsInRange(query, keyOf(1), null)).toEqual([]);
    expect(await readLiveSnapshotsInRange(query, "", keyOf(1))).toEqual([
      { personId: ann, key: keyOf(1) },
    ]);
  });
});
