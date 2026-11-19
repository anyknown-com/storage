import { describe, expect, it } from "vitest";
import type { Query } from "../query";
import type { Store } from "../store";
import { readRows } from "../thread/read-rows";
import type { AppPublish } from "./app";
import {
  ann,
  attemptOf,
  bob,
  flow,
  goal,
  intend,
  makePublic,
  manifest,
  run,
  withApp,
} from "./fixture";
import { publishVersion } from "./publish-version";
import { readApp } from "./read-app";
import { readVersions } from "./read-versions";
import { shareVersion } from "./share-version";

const comment = "00000000-0000-0000-0000-0000000000d1";
const other = "00000000-0000-0000-0000-0000000000d2";

const next: AppPublish = {
  personId: ann,
  appId: flow,
  base: 1,
  manifest: manifest("b"),
  note: "第 4 步改成檢查訂閱用量",
  resolves: [comment],
};

async function addComments(store: Store) {
  const seal = (text: string) => store.vault.seal(ann, text);

  return store.query(
    `insert into app_comment (app_id, id, number, author, text, version)
     values ($1, $2, 1, $3, $5, 1), ($1, $4, 2, $3, $6, 1)`,
    [flow, comment, bob, other, await seal("第 4 步看不懂"), await seal("顏色太淡")],
  );
}

async function intents(query: Query) {
  const rows = await query<{ key: string }>("select key from pending_bytes order by key");

  return rows.map(({ key }) => key);
}

function resolved(query: Query) {
  return query<{ id: string }>(
    "select id from app_comment where resolved_at is not null order by id",
  );
}

describe("publishVersion", () => {
  it("stores the next version, moves the newest, marks the resolved comments and adds one app row", async () => {
    const store = await withApp();
    const { query } = store;

    await intend(query, "b");

    await addComments(store);

    const written = await publishVersion(store, next, {
      id: crypto.randomUUID(),
      itemId: goal,
      runId: run,
      model: "fake",
    });

    expect(written?.app).toMatchObject({ version: 2, sharedVersion: null });
    expect(written?.row).toMatchObject({
      kind: "app",
      itemId: goal,
      runId: run,
      body: {
        appId: flow,
        slug: "loop-flow",
        version: 2,
        note: "第 4 步改成檢查訂閱用量",
        by: "ai",
      },
    });
    expect((await readVersions(store, flow))[0]).toMatchObject({
      version: 2,
      manifest: manifest("b"),
      runId: run,
    });
    expect(await resolved(query)).toEqual([{ id: comment }]);
  });

  it("stores no version, no app change and no thread row on a stale base", async () => {
    const store = await withApp();
    const { query } = store;

    await intend(query, "b");

    await addComments(store);

    const before = await readApp(store, ann, flow);
    const rows = await readRows(store, ann, 0);

    expect(
      await publishVersion(store, { ...next, base: 0 }, { id: crypto.randomUUID() }),
    ).toBeNull();
    expect(
      await publishVersion(store, { ...next, personId: bob }, { id: crypto.randomUUID() }),
    ).toBeNull();
    expect(await readApp(store, ann, flow)).toEqual(before);
    expect(await readVersions(store, flow)).toHaveLength(1);
    expect(await readRows(store, ann, 0)).toEqual(rows);
    expect(await resolved(query)).toEqual([]);
  });

  it("never moves the shared version", async () => {
    const store = await withApp();
    const { query } = store;

    await intend(query, "b");

    await makePublic(query);
    await shareVersion(
      store,
      { personId: ann, frameId: crypto.randomUUID(), appId: flow, version: 1, by: "person" },
      { id: crypto.randomUUID() },
    );

    const written = await publishVersion(store, next, { id: crypto.randomUUID() });

    expect(written?.app).toMatchObject({ version: 2, sharedVersion: 1 });
    expect(written?.row.body).not.toHaveProperty("shared");
    expect(await readApp(store, ann, flow)).toMatchObject({ version: 2, sharedVersion: 1 });
  });

  it("consumes the intent of the fresh blobs and keeps the key of unchanged content", async () => {
    const store = await withApp();
    const { query } = store;

    await intend(query, "b");
    await publishVersion(store, next, { id: crypto.randomUUID() });

    const [, second] = (await readVersions(store, flow)).map((version) => version.manifest.files);

    expect(await intents(query)).toEqual([]);
    expect(second?.find(({ path }) => path === "app.js")?.key).toBe(manifest("a").files[1]?.key);
  });

  it("writes nothing when the intent of a fresh blob is gone", async () => {
    const store = await withApp();

    expect(await publishVersion(store, next, { id: crypto.randomUUID() })).toBeNull();
    expect(await readVersions(store, flow)).toHaveLength(1);
  });

  it("writes nothing and keeps the intent while the app is fenced or its owner is deleting", async () => {
    for (const fence of [
      "update app set purge_pending = true",
      "update person set deleting_at = now()",
    ]) {
      const store = await withApp();
      const { query } = store;

      await intend(query, "b");
      await query(fence);

      expect(await publishVersion(store, next, { id: crypto.randomUUID() })).toBeNull();
      expect(await query("select version from app_version")).toHaveLength(1);
      expect(await intents(query)).toEqual([attemptOf("b")]);
    }
  });
});
