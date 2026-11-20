import { describe, expect, it } from "vitest";
import { ann, database, keyOf, staged, states } from "./fixture";
import { deleteStaleStaged } from "./delete-stale-staged";
import { readExportGate } from "./read-export-gate";
import { swapSearchSnapshot } from "./swap-search-snapshot";

describe("deleteStaleStaged", () => {
  it("deletes only rows still staged and staged more than an hour ago", async () => {
    const query = await database();
    const live = await staged(query, 1);

    await swapSearchSnapshot(query, live, await readExportGate(query, ann));
    await staged(query, 2);
    await staged(query, 3);
    await query(
      "update search_snapshot set staged_at = now() - interval '61 minutes' where key <> $1",
      [keyOf(3)],
    );

    expect(await deleteStaleStaged(query)).toEqual([{ personId: ann, key: keyOf(2) }]);
    expect(await states(query)).toEqual([
      { key: keyOf(1), state: "live" },
      { key: keyOf(3), state: "staged" },
    ]);
  });
});
