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
    const query = await withTwoVersions();
    const add = { ...frame(), email: "Bob@Example.com" };
    const remove = { ...frame(), email: "BOB@example.com" };

    expect(await addViewer(query, { ...add, personId: bob })).toBeNull();
    expect(await addViewer(query, add)).toBe("written");
    expect(await readViewers(query, flow)).toEqual([
      { email: "bob@example.com", seenAt: null, signedIn: true },
    ]);
    expect(await removeViewer(query, remove)).toBe("written");
    expect(await addViewer(query, add)).toBe("known");
    expect(await readViewers(query, flow)).toEqual([]);
    expect(await query("select kind from app_receipt")).toEqual([
      { kind: "app-viewer" },
      { kind: "app-viewer" },
    ]);
  });

  it("records the first view only and lists viewers who have not signed in", async () => {
    const query = await withTwoVersions();

    await addViewer(query, { ...frame(), email: "missing@example.com" });
    await addViewer(query, { ...frame(), email: "BOB@example.com" });
    const seenAt = await markSeen(query, flow, "Bob@Example.com");

    expect(seenAt).toBeInstanceOf(Date);
    expect(await markSeen(query, flow, "bob@example.com")).toBeNull();
    const viewers = await readViewers(query, flow);

    expect(viewers).toHaveLength(2);
    expect(viewers).toEqual(
      expect.arrayContaining([
        { email: "missing@example.com", seenAt: null, signedIn: false },
        { email: "bob@example.com", seenAt, signedIn: true },
      ]),
    );
  });

  it("moves the share pointer only when leaving private, and never on a replay", async () => {
    const query = await withTwoVersions();
    const named = { ...frame(), visibility: "named" } as const;

    expect(await setVisibility(query, named)).toBe("written");
    expect(await readApp(query, ann, flow)).toMatchObject({
      visibility: "named",
      sharedVersion: 2,
    });
    await intend(query, "c");
    await publishVersion(
      query,
      { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
      { id: crypto.randomUUID() },
    );
    await setVisibility(query, { ...frame(), visibility: "public" });
    expect(await readApp(query, ann, flow)).toMatchObject({
      visibility: "public",
      sharedVersion: 2,
    });
    await setVisibility(query, { ...frame(), visibility: "private" });
    expect(await setVisibility(query, named)).toBe("known");
    expect(await readApp(query, ann, flow)).toMatchObject({
      visibility: "private",
      sharedVersion: 2,
    });
    await setVisibility(query, { ...frame(), visibility: "named" });
    expect(await readApp(query, ann, flow)).toMatchObject({
      visibility: "named",
      sharedVersion: 3,
    });
  });
});
