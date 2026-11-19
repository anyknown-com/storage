import { describe, expect, it } from "vitest";
import { readRows } from "../thread/read-rows";
import { createApp } from "./create-app";
import { ann, bob, database, flow, goal, intend, manifest, newApp, run } from "./fixture";
import { readVersions } from "./read-versions";

const handed = "00000000-0000-0000-0000-0000000000a1";

describe("createApp", () => {
  it("stores a private v1, its manifest and one app row with the item and run", async () => {
    const store = await database();
    const { query } = store;

    await intend(query, "a");

    const written = await createApp(store, newApp(), { id: handed, runId: run, model: "fake" });

    expect(written?.app).toEqual({
      id: flow,
      slug: "loop-flow",
      title: "loop 流程圖",
      visibility: "private",
      version: 1,
      sharedVersion: null,
      itemId: goal,
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
    });
    expect(written?.row).toMatchObject({
      id: handed,
      seq: 2,
      kind: "app",
      itemId: goal,
      runId: run,
      model: "fake",
      body: {
        appId: flow,
        title: "loop 流程圖",
        slug: "loop-flow",
        version: 1,
        note: "第一版",
        by: "ai",
      },
    });
    expect(await readVersions(store, flow)).toEqual([
      {
        version: 1,
        manifest: manifest("a"),
        note: "第一版",
        restoredFrom: null,
        runId: run,
        model: "fake",
        createdAt: expect.any(Date),
      },
    ]);
  });

  it("returns null and stores nothing when the slug is taken", async () => {
    const store = await database();
    const { query } = store;

    await intend(query, "a");
    await createApp(store, newApp(), { id: handed });

    const other = crypto.randomUUID();

    expect(
      await createApp(store, newApp({ personId: bob, id: other, itemId: null }), {
        id: crypto.randomUUID(),
      }),
    ).toBeNull();
    expect(await readVersions(store, other)).toEqual([]);
    expect(await readRows(store, bob, 0)).toEqual([]);
    expect((await readRows(store, ann, 0)).map(({ id }) => id)).toContain(handed);
  });

  it("throws and stores nothing when the intent of a blob is gone", async () => {
    const store = await database();

    await expect(createApp(store, newApp(), { id: handed })).rejects.toThrow("intents");
    expect(await readVersions(store, flow)).toEqual([]);
  });
});
