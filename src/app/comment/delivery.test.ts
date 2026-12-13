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

it("distinguishes a working fix from a delivered fix, including after a restore", async () => {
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

  const check = async (delivered: boolean) => {
    const fix = { fixedInVersion: 3, delivered };

    expect(await state()).toEqual({ id: commentId, resolved: true, ...fix });
    expect(await readComments(store, flow)).toMatchObject([{ version: 2, ...fix }]);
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
  await check(false);
  await share(3, 2);
  await check(true);

  await restoreVersion(store, { ...frame(), version: 2 }, row());
  await check(true);
  await share(4, 3);
  await check(false);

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
});
