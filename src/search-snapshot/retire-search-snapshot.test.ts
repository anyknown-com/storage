import { describe, expect, it } from "vitest";
import { ann, database, keyOf, staged } from "./fixture";
import { deleteSearchSnapshot } from "./delete-search-snapshot";
import { readExportGate } from "./read-export-gate";
import { readRetiredSnapshots } from "./read-retired-snapshots";
import { readSearchSnapshot } from "./read-search-snapshot";
import { retireSearchSnapshot } from "./retire-search-snapshot";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("retireSearchSnapshot", () => {
  it("retires one key, or every row of the person, and a retired row can be deleted", async () => {
    const query = await database();
    const live = await staged(query, 1);

    await swapSearchSnapshot(query, live, await readExportGate(query, ann));
    await staged(query, 2);
    await retireSearchSnapshot(query, ann, keyOf(2));

    expect(await readRetiredSnapshots(query, ann)).toEqual([keyOf(2)]);

    await retireSearchSnapshot(query, ann, null);

    expect(await readSearchSnapshot(query, ann)).toBeNull();
    expect(await readRetiredSnapshots(query, ann)).toEqual([keyOf(1), keyOf(2)]);

    await deleteSearchSnapshot(query, live);

    expect(await readRetiredSnapshots(query, ann)).toEqual([keyOf(2)]);
  });

  it("deletes no row that is not retired", async () => {
    const query = await database();
    const snapshot = await staged(query, 1);

    await deleteSearchSnapshot(query, snapshot);
    await swapSearchSnapshot(query, snapshot, await readExportGate(query, ann));
    await deleteSearchSnapshot(query, snapshot);

    expect((await readSearchSnapshot(query, ann))?.key).toBe(keyOf(1));
  });
});
