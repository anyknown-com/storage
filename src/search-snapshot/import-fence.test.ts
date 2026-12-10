import { describe, expect, it } from "vitest";
import { deleteStaleStaged } from "./delete-stale-staged";
import { ann, database, keyOf, staged, states } from "./fixture";
import { markSearchSnapshotLost } from "./mark-search-snapshot-lost";
import { readExportGate } from "./read-export-gate";
import { readLiveSnapshotsInRange } from "./read-live-snapshots-in-range";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("import fence", () => {
  it("leaves the snapshots of a person taking an import alone until the import ends", async () => {
    const query = await database();
    const live = await staged(query, 1);

    await swapSearchSnapshot(query, live, await readExportGate(query, ann));
    await staged(query, 2);
    await query("update search_snapshot set staged_at = now() - interval '61 minutes'");
    await query("update person set importing = true where id = $1", [ann]);

    expect(await readLiveSnapshotsInRange(query, "", null)).toEqual([]);
    expect(await deleteStaleStaged(query)).toEqual([]);
    expect(await markSearchSnapshotLost(query, live)).toBe(false);
    expect(await states(query)).toEqual([
      { key: keyOf(1), state: "live" },
      { key: keyOf(2), state: "staged" },
    ]);

    await query("update person set importing = false where id = $1", [ann]);

    expect(await readLiveSnapshotsInRange(query, "", null)).toEqual([
      { personId: ann, key: keyOf(1) },
    ]);
    expect(await deleteStaleStaged(query)).toEqual([{ personId: ann, key: keyOf(2) }]);
    expect(await markSearchSnapshotLost(query, live)).toBe(true);
  });
});
