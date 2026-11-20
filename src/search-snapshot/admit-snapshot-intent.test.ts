import { describe, expect, it } from "vitest";
import { admitSnapshotIntent } from "./admit-snapshot-intent";
import { ann, database, keyOf, openPurgeJob } from "./fixture";
import { readExportGate } from "./read-export-gate";

const intents = async (query: Awaited<ReturnType<typeof database>>) =>
  (await query<{ key: string }>("select key from pending_bytes")).map(({ key }) => key);

describe("admitSnapshotIntent", () => {
  it("stores the intent while the gate the export read still holds", async () => {
    const query = await database();
    const { purgeEpoch } = await readExportGate(query, ann);

    expect(await admitSnapshotIntent(query, ann, keyOf(1), 10, purgeEpoch)).toBe("admitted");
    expect(await intents(query)).toEqual([keyOf(1)]);
  });

  it("stores nothing after a fence raised purge_epoch, or while a purge job is open", async () => {
    const query = await database();
    const { purgeEpoch } = await readExportGate(query, ann);

    await openPurgeJob(query);

    expect(await admitSnapshotIntent(query, ann, keyOf(1), 10, purgeEpoch)).toBe("gate-closed");

    await query("update purge_job set state = 'done'");
    await query("update person set purge_epoch = purge_epoch + 1");

    expect(await admitSnapshotIntent(query, ann, keyOf(2), 10, purgeEpoch)).toBe("gate-closed");
    expect(await intents(query)).toEqual([]);
  });
});
