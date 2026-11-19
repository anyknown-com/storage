import { describe, expect, it } from "vitest";
import type { Query } from "../query";
import { readRows } from "../thread/read-rows";
import type { AppRestore } from "./app";
import { ann, bob, flow, intend, makePublic, manifest, withTwoVersions } from "./fixture";
import { publishVersion } from "./publish-version";
import { readApp } from "./read-app";
import { readVersions } from "./read-versions";
import { restoreVersion } from "./restore-version";
import { shareVersion } from "./share-version";

const frame = "00000000-0000-0000-0000-0000000000f1";

const restore: AppRestore = { personId: ann, frameId: frame, appId: flow, version: 1 };

function share(query: Query, version: number) {
  return shareVersion(
    query,
    { personId: ann, frameId: crypto.randomUUID(), appId: flow, version, by: "person" },
    { id: crypto.randomUUID() },
  );
}

describe("restoreVersion", () => {
  it("copies the manifest of the old version as a new version", async () => {
    const query = await withTwoVersions();

    const written = await restoreVersion(query, restore, { id: crypto.randomUUID() });

    expect(written).toMatchObject({
      app: { version: 3, sharedVersion: null },
      row: { kind: "app", body: { version: 3, restoredFrom: 1, by: "person" } },
    });
    expect(written).not.toHaveProperty("row.body.shared");
    expect(
      (await readVersions(query, flow)).map(({ version, manifest: files, restoredFrom }) => ({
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

  it("shares the restored version when viewers have seen it", async () => {
    const query = await withTwoVersions();

    await makePublic(query);
    await share(query, 1);
    await share(query, 2);

    expect(await restoreVersion(query, restore, { id: crypto.randomUUID() })).toMatchObject({
      app: { version: 3, sharedVersion: 3 },
      row: { body: { version: 3, restoredFrom: 1, shared: 3 } },
    });
  });

  it("keeps the shared version when the restored version was never shared", async () => {
    const query = await withTwoVersions();

    await makePublic(query);
    await share(query, 1);
    await intend(query, "c");
    await publishVersion(
      query,
      { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
      { id: crypto.randomUUID() },
    );

    const written = await restoreVersion(
      query,
      { ...restore, version: 2 },
      { id: crypto.randomUUID() },
    );

    expect(written).toMatchObject({ app: { version: 4, sharedVersion: 1 } });
    expect(written).not.toHaveProperty("row.body.shared");
  });

  it("keeps the shared version when the restored version was skipped", async () => {
    const query = await withTwoVersions();

    await makePublic(query);
    await share(query, 1);
    await intend(query, "c");
    await publishVersion(
      query,
      { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
      { id: crypto.randomUUID() },
    );
    await share(query, 3);

    const written = await restoreVersion(
      query,
      { ...restore, version: 2 },
      { id: crypto.randomUUID() },
    );

    expect(written).toMatchObject({ app: { version: 4, sharedVersion: 3 } });
    expect(written).not.toHaveProperty("row.body.shared");
  });

  it("changes nothing for a known frame id", async () => {
    const query = await withTwoVersions();

    await restoreVersion(query, restore, { id: crypto.randomUUID() });

    const rows = await readRows(query, ann, 0);

    expect(await restoreVersion(query, restore, { id: crypto.randomUUID() })).toBe("known");
    expect(await readVersions(query, flow)).toHaveLength(3);
    expect(await readRows(query, ann, 0)).toEqual(rows);
  });

  it("refuses the newest version, an unknown version and another person's app", async () => {
    const query = await withTwoVersions();
    const before = await readApp(query, ann, flow);

    for (const refused of [
      { ...restore, version: 2 },
      { ...restore, version: 7 },
      { ...restore, personId: bob },
    ]) {
      expect(await restoreVersion(query, refused, { id: crypto.randomUUID() })).toBeNull();
    }

    expect(await readApp(query, ann, flow)).toEqual(before);
    expect(await query("select count(*)::int as n from app_receipt")).toEqual([{ n: 0 }]);
  });

  it("refuses while the app is fenced or its owner is deleting", async () => {
    for (const fence of [
      "update app set purge_pending = true",
      "update person set deleting_at = now()",
    ]) {
      const query = await withTwoVersions();

      await query(fence);

      expect(await restoreVersion(query, restore, { id: crypto.randomUUID() })).toBeNull();
      expect(await query("select version from app_version")).toHaveLength(2);
    }
  });
});
