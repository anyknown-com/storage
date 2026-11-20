import { describe, expect, it } from "vitest";
import { revokeIntent } from "../pending-bytes";
import { ann, database, keyOf, snapshotOf, staged, states } from "./fixture";
import { stageSearchSnapshot } from "./stage-search-snapshot";

describe("stageSearchSnapshot", () => {
  it("takes the intent in the same statement", async () => {
    const query = await database();

    await staged(query, 1);

    expect(await query("select key from pending_bytes")).toEqual([]);
    expect(await states(query)).toEqual([{ key: keyOf(1), state: "staged" }]);
  });

  it("writes nothing when its intent was revoked", async () => {
    const query = await database();
    const snapshot = await snapshotOf(query, 1);

    await query("insert into pending_bytes (person_id, key, bytes) values ($1, $2, 300)", [
      ann,
      snapshot.key,
    ]);
    await revokeIntent(query, snapshot, new Date(Date.now() + 1000));

    expect(await stageSearchSnapshot(query, snapshot)).toBe(false);
    expect(await states(query)).toEqual([]);
  });
});
