import { describe, expect, it } from "vitest";
import type { Store } from "../store";
import { readRows } from "../thread/read-rows";
import type { AppRestore } from "./app";
import { confirmShare } from "./confirm-share";
import { ann, bob, flow, intend, makePublic, manifest, withTwoVersions } from "./fixture";
import { publishVersion } from "./publish-version";
import { readApp } from "./read-app";
import { readVersions } from "./read-versions";
import { renameApp } from "./rename/rename-app";
import { restoreVersion } from "./restore-version";
import { shareVersion } from "./share-version";

const frame = "00000000-0000-0000-0000-0000000000f1";

const restore: AppRestore = { personId: ann, frameId: frame, appId: flow, version: 1 };

const row = () => ({ id: crypto.randomUUID() });

function share(store: Store, version: number) {
  return shareVersion(
    store,
    { personId: ann, frameId: crypto.randomUUID(), appId: flow, version, by: "person" },
    { id: crypto.randomUUID() },
  );
}

describe("restoreVersion", () => {
  it("copies the manifest of the old version as a new version", async () => {
    const store = await withTwoVersions();

    const written = await restoreVersion(store, restore, { id: crypto.randomUUID() });

    expect(written).toMatchObject({
      app: { version: 3, sharedVersion: null },
      row: { kind: "app", body: { version: 3, restoredFrom: 1, by: "person" } },
    });
    expect(written).not.toHaveProperty("row.body.shared");
    expect(
      (await readVersions(store, flow)).map(({ version, manifest: files, restoredFrom }) => ({
        version,
        files,
        restoredFrom,
      })),
    ).toEqual([
      { version: 3, files: manifest("a"), restoredFrom: 1 },
      { version: 2, files: manifest("b"), restoredFrom: null },
      { version: 1, files: manifest("a"), restoredFrom: null },
    ]);
  });

  it("keeps the audience on v2 when restoring previously shared v1", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    await makePublic(query);
    await share(store, 1);
    await share(store, 2);

    const written = await restoreVersion(store, restore, { id: crypto.randomUUID() });

    expect(written).toMatchObject({
      app: { version: 3, sharedVersion: 2 },
      row: { body: { version: 3, restoredFrom: 1, by: "person" } },
    });
    expect(written).not.toHaveProperty("row.body.shared");
    expect(await readApp(store, ann, flow)).toMatchObject({ version: 3, sharedVersion: 2 });
    expect(
      await query("select shared_at from app_version where app_id = $1 and version = 3", [flow]),
    ).toEqual([{ shared_at: null }]);
  });

  it("keeps the shared version when the restored version was never shared", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    await makePublic(query);
    await share(store, 1);
    await intend(query, "c");
    await publishVersion(
      store,
      { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
      { id: crypto.randomUUID() },
    );

    const written = await restoreVersion(
      store,
      { ...restore, version: 2 },
      { id: crypto.randomUUID() },
    );

    expect(written).toMatchObject({ app: { version: 4, sharedVersion: 1 } });
    expect(written).not.toHaveProperty("row.body.shared");
  });

  it("keeps the shared version when the restored version was skipped", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    await makePublic(query);
    await share(store, 1);
    await intend(query, "c");
    await publishVersion(
      store,
      { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
      { id: crypto.randomUUID() },
    );
    await share(store, 3);

    const written = await restoreVersion(
      store,
      { ...restore, version: 2 },
      { id: crypto.randomUUID() },
    );

    expect(written).toMatchObject({ app: { version: 4, sharedVersion: 3 } });
    expect(written).not.toHaveProperty("row.body.shared");
  });

  it("changes nothing for a known frame id", async () => {
    const store = await withTwoVersions();

    await restoreVersion(store, restore, { id: crypto.randomUUID() });

    const rows = await readRows(store, ann, 0);

    expect(await restoreVersion(store, restore, { id: crypto.randomUUID() })).toBe("known");
    expect(await readVersions(store, flow)).toHaveLength(3);
    expect(await readRows(store, ann, 0)).toEqual(rows);
  });

  it("never acknowledges a restore using a rejected share or another app's receipt", async () => {
    const store = await withTwoVersions();

    const rejected = {
      ...restore,
      by: "person" as const,
      visibility: "public" as const,
      viewers: [],
      base: { visibility: "private" as const, sharedVersion: null, viewers: [] },
    };

    expect(await confirmShare(store, rejected, row())).toBe("stale");
    expect(await restoreVersion(store, restore, row())).toBeNull();
    expect(await renameApp(store, { ...restore, slug: "not-written" })).toBeNull();
    expect(await readApp(store, ann, flow)).toMatchObject({ version: 2, slug: "loop-flow" });

    const fresh = { ...restore, frameId: crypto.randomUUID() };

    expect(await restoreVersion(store, fresh, row())).toMatchObject({ app: { version: 3 } });
    expect(await restoreVersion(store, fresh, row())).toBe("known");
    expect(await restoreVersion(store, { ...fresh, appId: crypto.randomUUID() }, row())).toBeNull();
  });

  it("refuses the newest version, an unknown version and another person's app", async () => {
    const store = await withTwoVersions();
    const { query } = store;
    const before = await readApp(store, ann, flow);

    for (const refused of [
      { ...restore, version: 2 },
      { ...restore, version: 7 },
      { ...restore, personId: bob },
    ]) {
      expect(await restoreVersion(store, refused, { id: crypto.randomUUID() })).toBeNull();
    }

    expect(await readApp(store, ann, flow)).toEqual(before);
    expect(await query("select count(*)::int as n from app_receipt")).toEqual([{ n: 0 }]);
  });

  it("refuses while the app is fenced or its owner is deleting", async () => {
    for (const fence of [
      "update app set purge_pending = true",
      "update person set deleting_at = now()",
    ]) {
      const store = await withTwoVersions();
      const { query } = store;

      await query(fence);

      expect(await restoreVersion(store, restore, { id: crypto.randomUUID() })).toBeNull();
      expect(await query("select version from app_version")).toHaveLength(2);
    }
  });
});
