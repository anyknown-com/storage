import { describe, expect, it } from "vitest";
import { ann, database, keyOf, staged, states } from "./fixture";
import { markSearchSnapshotLost } from "./mark-search-snapshot-lost";
import { readExportGate } from "./read-export-gate";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("markSearchSnapshotLost", () => {
  it("marks the row only while it still names the key and is live, once", async () => {
    const query = await database();
    const first = await staged(query, 1);

    expect(await markSearchSnapshotLost(query, first)).toBe(false);

    await swapSearchSnapshot(query, first, await readExportGate(query, ann));

    expect(await markSearchSnapshotLost(query, { personId: ann, key: keyOf(2) })).toBe(false);
    expect(await markSearchSnapshotLost(query, first)).toBe(true);
    expect(await markSearchSnapshotLost(query, first)).toBe(false);
    expect(await states(query)).toEqual([{ key: keyOf(1), state: "lost" }]);
  });
});
