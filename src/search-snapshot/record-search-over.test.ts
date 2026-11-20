import { describe, expect, it } from "vitest";
import { ann, database, keyOf, snapshotOf, staged, states } from "./fixture";
import { readExportGate } from "./read-export-gate";
import { readSearchSnapshot } from "./read-search-snapshot";
import { recordSearchOver } from "./record-search-over";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("recordSearchOver", () => {
  it("keeps the counts without an object and retires the live row", async () => {
    const query = await database();
    const live = await staged(query, 1);
    const { key: _, size: __, ...counts } = await snapshotOf(query, 2);
    const over = { ...counts, purgeEpoch: 3 };

    await swapSearchSnapshot(query, live, await readExportGate(query, ann));
    await recordSearchOver(query, { ...over, units: 50, purgeEpoch: 2 });
    await recordSearchOver(query, over);

    expect(await readSearchSnapshot(query, ann)).toEqual({
      ...over,
      key: null,
      size: null,
      state: "over",
      stagedAt: expect.any(Date),
    });
    expect(await states(query)).toEqual([
      { key: keyOf(1), state: "retired" },
      { key: null, state: "over" },
    ]);
  });
});
