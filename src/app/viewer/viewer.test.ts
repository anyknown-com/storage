import { describe, expect, it } from "vitest";
import { ann, bob, flow, intend, manifest, withTwoVersions } from "../fixture";
import { publishVersion } from "../publish-version";
import { readApp } from "../read-app";
import { addViewer } from "./add-viewer";
import { markSeen } from "./mark-seen";
import { readViewers } from "./read-viewers";
import { removeViewer } from "./remove-viewer";
import { setVisibility } from "./set-visibility";

const frame = () => ({ personId: ann, appId: flow, frameId: crypto.randomUUID() });

describe("app viewers", () => {
  it("does not re-add a removed viewer when the original add frame replays", async () => {
    const store = await withTwoVersions();
    const { query } = store;
    const add = { ...frame(), email: "Bob@Example.com" };
    const remove = { ...frame(), email: "BOB@example.com" };

    expect(await addViewer(store, { ...add, personId: bob })).toBeNull();
    expect(await addViewer(store, add)).toBe("written");
    expect(await readViewers(store, flow)).toEqual([
      { email: "bob@example.com", seenAt: null, signedIn: true },
    ]);
    expect(await removeViewer(store, remove)).toBe("written");
    expect(await addViewer(store, add)).toBe("known");
    expect(await readViewers(store, flow)).toEqual([]);
    expect(await query("select kind from app_receipt")).toEqual([
      { kind: "app-viewer" },
      { kind: "app-viewer" },
    ]);
  });

  it("records the first view only and lists viewers who have not signed in", async () => {
    const store = await withTwoVersions();

    await addViewer(store, { ...frame(), email: "missing@example.com" });
    await addViewer(store, { ...frame(), email: "BOB@example.com" });
    const seenAt = await markSeen(store, flow, "Bob@Example.com");

    expect(seenAt).toBeInstanceOf(Date);
    expect(await markSeen(store, flow, "bob@example.com")).toBeNull();
    const viewers = await readViewers(store, flow);

    expect(viewers).toHaveLength(2);
    expect(viewers).toEqual(
      expect.arrayContaining([
        { email: "missing@example.com", seenAt: null, signedIn: false },
        { email: "bob@example.com", seenAt, signedIn: true },
      ]),
    );
  });

  it("moves the share pointer only when leaving private, and never on a replay", async () => {
    const store = await withTwoVersions();
    const { query } = store;
    const named = { ...frame(), visibility: "named" } as const;

    expect(await setVisibility(store, named)).toBe("written");
    expect(await readApp(store, ann, flow)).toMatchObject({
      visibility: "named",
      sharedVersion: 2,
    });
    await intend(query, "c");
    await publishVersion(
      store,
      { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
      { id: crypto.randomUUID() },
    );
    await setVisibility(store, { ...frame(), visibility: "public" });
    expect(await readApp(store, ann, flow)).toMatchObject({
      visibility: "public",
      sharedVersion: 2,
    });
    await setVisibility(store, { ...frame(), visibility: "private" });
    expect(await setVisibility(store, named)).toBe("known");
    expect(await readApp(store, ann, flow)).toMatchObject({
      visibility: "private",
      sharedVersion: 2,
    });
    await setVisibility(store, { ...frame(), visibility: "named" });
    expect(await readApp(store, ann, flow)).toMatchObject({
      visibility: "named",
      sharedVersion: 3,
    });
  });
});
