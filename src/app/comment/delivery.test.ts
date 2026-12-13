import { expect, it } from "vitest";
import { confirmShare } from "../confirm-share";
import { ann, bob, flow, intend, manifest, withTwoVersions } from "../fixture";
import { publishVersion } from "../publish-version";
import { readAppState } from "../read-app-state";
import { restoreVersion } from "../restore-version";
import { insertComment } from "./insert-comment";
import { readComments } from "./read-comments";
import { resolveComment } from "./resolve-comment";

const row = () => ({ id: crypto.randomUUID() });
const frame = () => ({ personId: ann, appId: flow, frameId: crypto.randomUUID() });

async function fixedInThree() {
  const store = await withTwoVersions();

  const share = (version: number, sharedVersion: number | null) =>
    confirmShare(
      store,
      {
        ...frame(),
        version,
        by: "person",
        visibility: "public",
        viewers: [],
        base: {
          visibility: sharedVersion === null ? "private" : "public",
          sharedVersion,
          viewers: [],
        },
      },
      row(),
    );

  await share(2, null);

  const source = {
    appId: flow,
    id: crypto.randomUUID(),
    version: 2,
    author: bob,
    text: "Please adjust",
  };

  const commentId = source.id;
  const state = async () => (await readAppState(store, ann, flow))?.comments[0];

  const check = async (delivered: boolean, resolved = true, fixedInVersion = 3) => {
    const fix = { fixedInVersion, delivered };

    expect(await state()).toEqual({ id: commentId, resolved, ...fix });
    const comments = await readComments(store, flow);

    expect(comments).toMatchObject([{ version: 2, ...fix }]);
    expect(comments[0].resolvedAt !== null).toBe(resolved);
    expect((await insertComment(store, source))?.comment).toMatchObject(fix);
  };

  await insertComment(store, source);
  await intend(store.query, "c");
  await publishVersion(
    store,
    {
      personId: ann,
      appId: flow,
      base: 2,
      manifest: manifest("c"),
      note: "v3",
      resolves: [commentId],
    },
    row(),
  );

  return { store, share, state, check, commentId, source };
}

it("distinguishes a working fix from a delivered fix, including after a restore", async () => {
  const { store, share, state, check, commentId } = await fixedInThree();

  await check(false);
  await share(3, 2);
  await check(true);

  await restoreVersion(store, { ...frame(), version: 2 }, row());
  await check(true, false);
  expect(await readComments(store, flow, bob)).toMatchObject([
    { resolvedAt: expect.any(Date), delivered: true },
  ]);
  await share(4, 3);
  await check(false, false);

  await restoreVersion(store, { ...frame(), version: 3 }, row());
  await share(5, 4);
  await check(true);

  await resolveComment(store, { ...frame(), commentId, resolved: false });
  expect(await state()).toEqual({
    id: commentId,
    resolved: false,
    fixedInVersion: null,
    delivered: false,
  });
  await resolveComment(store, { ...frame(), commentId, resolved: true });
  expect(await state()).toEqual({
    id: commentId,
    resolved: true,
    fixedInVersion: null,
    delivered: false,
  });

  await intend(store.query, "d");
  await publishVersion(
    store,
    {
      personId: ann,
      appId: flow,
      base: 5,
      manifest: manifest("d"),
      note: "Versioned fix",
      resolves: [commentId],
    },
    row(),
  );
  await check(false, true, 6);
});

it("records a fresh v5 fix after v4 rolled back to v2, but keeps it on a normal v6", async () => {
  const { store, share, state, check, commentId } = await fixedInThree();

  await share(3, 2);
  await restoreVersion(store, { ...frame(), version: 2 }, row());
  await share(4, 3);

  const fix = async (base: number, key: string) => {
    await intend(store.query, key);
    await publishVersion(
      store,
      {
        personId: ann,
        appId: flow,
        base,
        manifest: manifest(key),
        note: "adjust",
        resolves: [commentId],
      },
      row(),
    );
  };

  expect(await state()).toMatchObject({ resolved: false, fixedInVersion: 3, delivered: false });
  await fix(4, "d");
  await check(false, true, 5);
  await share(5, 4);
  await check(true, true, 5);
  await fix(5, "e");
  await check(true, true, 5);
});

it("keeps the shared v3 fix when v5 re-fixes a rolled back working copy", async () => {
  const { store, share, state, source, commentId } = await fixedInThree();

  await share(3, 2);

  const [v3] = await readComments(store, flow, bob);

  await restoreVersion(store, { ...frame(), version: 2 }, row());
  await intend(store.query, "d");
  await publishVersion(
    store,
    {
      personId: ann,
      appId: flow,
      base: 4,
      manifest: manifest("d"),
      note: "v5",
      resolves: [commentId],
    },
    row(),
  );
  expect(await state()).toMatchObject({ resolved: true, fixedInVersion: 5, delivered: true });
  expect(await readComments(store, flow)).toMatchObject([
    { resolvedAt: expect.any(Date), fixedInVersion: 5, delivered: true },
  ]);
  expect(await readComments(store, flow, bob)).toEqual([v3]);
  expect((await insertComment(store, source))?.comment).toEqual(v3);

  await share(5, 3);
  await restoreVersion(store, { ...frame(), version: 3 }, row());
  expect(await state()).toMatchObject({ resolved: true, fixedInVersion: 3, delivered: true });
  expect(await readComments(store, flow)).toEqual([v3]);
  expect(await readComments(store, flow, bob)).toMatchObject([
    { fixedInVersion: 5, delivered: true },
  ]);

  await resolveComment(store, { ...frame(), commentId, resolved: false });
  expect(await state()).toMatchObject({ resolved: false, fixedInVersion: null, delivered: false });
  await share(6, 5);
  expect(await state()).toMatchObject({ resolved: false, fixedInVersion: null, delivered: false });
});
