import { expect, it } from "vitest";
import { readRows } from "../thread/read-rows";
import { confirmShare, type ConfirmShare } from "./confirm-share";
import { ann, flow, intend, manifest, withTwoVersions } from "./fixture";
import { publishVersion } from "./publish-version";
import { readAppState } from "./read-app-state";
import { markSeen } from "./viewer/mark-seen";

const row = () => ({ id: crypto.randomUUID() });

const share = (): ConfirmShare => ({
  personId: ann,
  appId: flow,
  frameId: crypto.randomUUID(),
  version: 2,
  by: "person",
  visibility: "named",
  viewers: ["Bob@example.com"],
  base: { visibility: "private", sharedVersion: null, viewers: [] },
});

it("refuses an offline confirmation after only the working version changes, without changing the app", async () => {
  const store = await withTwoVersions();
  const { query } = store;
  const pending = share();

  await intend(query, "c");
  await publishVersion(
    store,
    { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
    row(),
  );

  const before = await readAppState(store, ann, flow);
  const history = await readRows(store, ann, 0);

  expect(await confirmShare(store, pending, row())).toBe("stale");
  expect(await readAppState(store, ann, flow)).toEqual(before);
  expect(await query("select kind, frame_id from app_receipt")).toEqual([
    { kind: "app-share-stale", frame_id: pending.frameId },
  ]);
  expect(await readRows(store, ann, 0)).toEqual(history);
});

it("changes the complete audience once and refuses an older list even at the same version", async () => {
  const store = await withTwoVersions();
  const first = share();
  const base = { visibility: "named" as const, viewers: ["bob@example.com"], sharedVersion: 2 };
  const next = { ...share(), base, viewers: ["a@example.com", "bob@example.com"] };

  expect(await confirmShare(store, first, row())).toMatchObject({
    app: { sharedVersion: 2, visibility: "named" },
  });

  const seenAt = await markSeen(store, flow, "bob@example.com");

  expect(await confirmShare(store, next, row())).toBe("audience");

  const history = await readRows(store, ann, 0);

  expect(await confirmShare(store, { ...share(), base, viewers: [] }, row())).toBe("stale");
  expect(await confirmShare(store, first, row())).toBe("known");
  expect(await readRows(store, ann, 0)).toEqual(history);
  expect((await readAppState(store, ann, flow))?.viewers).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ email: "bob@example.com", seenAt }),
      expect.objectContaining({ email: "a@example.com" }),
    ]),
  );
  expect(await store.query("select count(*)::int as n from app_receipt")).toEqual([{ n: 3 }]);
});

it("keeps a stale confirmation refused when its original audience comes back", async () => {
  const store = await withTwoVersions();
  const pending = { ...share(), visibility: "public" as const, viewers: [] };

  await confirmShare(store, share(), row());
  expect(await confirmShare(store, pending, row())).toBe("stale");

  const unshare = {
    ...share(),
    visibility: "private" as const,
    viewers: [],
    base: { visibility: "named" as const, viewers: ["bob@example.com"], sharedVersion: 2 },
  };

  expect(await confirmShare(store, unshare, row())).toBe("private");

  const before = await readAppState(store, ann, flow);
  const history = await readRows(store, ann, 0);

  expect(await confirmShare(store, pending, row())).toBe("stale");
  expect(await readAppState(store, ann, flow)).toEqual(before);
  expect(await readRows(store, ann, 0)).toEqual(history);
  expect(
    await confirmShare(store, { ...pending, frameId: crypto.randomUUID() }, row()),
  ).toMatchObject({
    app: { sharedVersion: 2, visibility: "public" },
  });
});

it("rolls the audience and receipt back if the thread insert fails", async () => {
  const store = await withTwoVersions();
  const [prior] = await readRows(store, ann, 0);
  const before = await readAppState(store, ann, flow);
  const request = share();

  await expect(confirmShare(store, request, { id: prior.id })).rejects.toThrow(/duplicate key/);
  expect(await readAppState(store, ann, flow)).toEqual(before);
  expect(await store.query("select * from app_receipt")).toEqual([]);
  expect(await confirmShare(store, request, row())).toMatchObject({ app: { sharedVersion: 2 } });
});

it("removes a viewer from shared v2 without publishing working v3 or re-stamping v2", async () => {
  const store = await withTwoVersions();
  const { query } = store;
  const first = { ...share(), viewers: ["a@example.com", "bob@example.com"] };

  await confirmShare(store, first, row());
  await intend(query, "c");
  await publishVersion(
    store,
    { personId: ann, appId: flow, base: 2, manifest: manifest("c"), note: "v3", resolves: [] },
    row(),
  );

  const history = await readRows(store, ann, 0);

  const stamps = () =>
    query("select version, shared_at from app_version where app_id = $1 order by version", [flow]);

  const before = await stamps();
  const base = { visibility: "named" as const, viewers: first.viewers, sharedVersion: 2 };
  const removal = { ...share(), base, viewers: ["a@example.com"] };

  expect(
    await confirmShare(store, { ...removal, version: 1, frameId: crypto.randomUUID() }, row()),
  ).toBe("stale");
  expect(await confirmShare(store, removal, row())).toBe("audience");
  expect(await confirmShare(store, removal, row())).toBe("known");
  expect(await readAppState(store, ann, flow)).toMatchObject({
    version: 3,
    sharedVersion: 2,
    visibility: "named",
    viewers: [{ email: "a@example.com" }],
  });
  expect(await stamps()).toEqual(before);
  expect(await readRows(store, ann, 0)).toEqual(history);
});
