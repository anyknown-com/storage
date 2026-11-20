import { describe, expect, it } from "vitest";
import { ann, database, keyOf, staged, states } from "./fixture";
import { readExportGate } from "./read-export-gate";
import { recordSearchOver } from "./record-search-over";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("swapSearchSnapshot", () => {
  it("makes the staged row live and retires the old live row", async () => {
    const query = await database();
    const first = await staged(query, 1);

    await swapSearchSnapshot(query, first, await readExportGate(query, ann));

    const second = await staged(query, 2);

    expect(await swapSearchSnapshot(query, second, await readExportGate(query, ann))).toBe(true);
    expect(await states(query)).toEqual([
      { key: keyOf(1), state: "retired" },
      { key: keyOf(2), state: "live" },
    ]);
  });

  it("clears the over row", async () => {
    const query = await database();
    const snapshot = await staged(query, 1);

    await recordSearchOver(query, { ...snapshot, purgeEpoch: 0 });
    await swapSearchSnapshot(query, snapshot, await readExportGate(query, ann));

    expect(await states(query)).toEqual([{ key: keyOf(1), state: "live" }]);
  });

  it.each([
    ["purge_epoch", "purge_epoch = purge_epoch + 1"],
    ["search_epoch", "search_epoch = gen_random_uuid()"],
  ])("changes nothing when %s moved after the gate was read", async (_, move) => {
    const query = await database();
    const first = await staged(query, 1);

    await swapSearchSnapshot(query, first, await readExportGate(query, ann));

    const second = await staged(query, 2);
    const gate = await readExportGate(query, ann);

    await query(`update person set ${move} where id = $1`, [ann]);

    expect(await swapSearchSnapshot(query, second, gate)).toBe(false);
    expect(await states(query)).toEqual([
      { key: keyOf(1), state: "live" },
      { key: keyOf(2), state: "staged" },
    ]);
  });
});
