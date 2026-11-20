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

    await swapSearchSnapshot(query, live, await readExportGate(query, ann));
    await recordSearchOver(query, { ...counts, units: 50 });
    await recordSearchOver(query, counts);

    expect(await readSearchSnapshot(query, ann)).toEqual({
      ...counts,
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
