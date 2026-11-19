import { describe, expect, it } from "vitest";
import { readRows } from "../thread/read-rows";
import type { AppShare } from "./app";
import { ann, flow, goal, makePublic, run, withTwoVersions } from "./fixture";
import { readApp } from "./read-app";
import { shareVersion } from "./share-version";

const first = "00000000-0000-0000-0000-0000000000f1";
const second = "00000000-0000-0000-0000-0000000000f2";

const share: AppShare = { personId: ann, frameId: first, appId: flow, version: 1, by: "person" };

describe("shareVersion", () => {
  it("moves the shared version and adds one app row with the version's note", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    await makePublic(query);

    const written = await shareVersion(
      store,
      { ...share, version: 2, by: "ai" },
      { id: crypto.randomUUID(), itemId: goal, runId: run, model: "fake" },
    );

    expect(written).toMatchObject({
      app: { version: 2, sharedVersion: 2 },
      row: {
        kind: "app",
        itemId: goal,
        runId: run,
        body: { appId: flow, version: 2, note: "v2", shared: 2, by: "ai" },
      },
    });
  });

  it("changes nothing for a known frame id, even after a later share", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    await makePublic(query);
    await shareVersion(store, share, { id: crypto.randomUUID() });
    await shareVersion(
      store,
      { ...share, frameId: second, version: 2 },
      { id: crypto.randomUUID() },
    );

    const rows = await readRows(store, ann, 0);

    expect(await shareVersion(store, share, { id: crypto.randomUUID() })).toBe("known");
    expect(await readApp(store, ann, flow)).toMatchObject({ sharedVersion: 2 });
    expect(await readRows(store, ann, 0)).toEqual(rows);
  });

  it("refuses a private app, an unknown version and the version already shared", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    expect(await shareVersion(store, share, { id: crypto.randomUUID() })).toBeNull();

    await makePublic(query);
    await shareVersion(store, { ...share, frameId: second }, { id: crypto.randomUUID() });

    for (const refused of [
      { ...share, version: 3 },
      { ...share, frameId: crypto.randomUUID() },
    ]) {
      expect(await shareVersion(store, refused, { id: crypto.randomUUID() })).toBeNull();
    }

    expect(await readApp(store, ann, flow)).toMatchObject({ sharedVersion: 1 });
  });
});
