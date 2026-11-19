import { describe, expect, it } from "vitest";
import { readCommentApp } from "./comment/read-comment-app";
import { readComments } from "./comment/read-comments";
import { ann, bob, flow, withApp } from "./fixture";
import { readApp } from "./read-app";
import { readAppById } from "./read-app-by-id";
import { readAppBySlug } from "./read-app-by-slug";
import { readAppState } from "./read-app-state";
import { readApps } from "./read-apps";
import { readVersions } from "./read-versions";
import { readViewers } from "./viewer/read-viewers";

const comment = "00000000-0000-0000-0000-0000000000c9";

describe("readApp", () => {
  it("reads the app of its owner and nobody else", async () => {
    const store = await withApp();

    expect(await readApp(store, ann, flow)).toMatchObject({ id: flow, slug: "loop-flow" });
    expect(await readApp(store, bob, flow)).toBeNull();
    expect(await readApp(store, ann, crypto.randomUUID())).toBeNull();
  });

  it("reads an app as gone, with its versions, comments and viewers, once its purge is pending", async () => {
    const store = await withApp();
    const { query } = store;

    await query("insert into app_viewer (app_id, email) values ($1, 'bob@example.com')", [flow]);
    await query(
      `insert into app_comment (app_id, id, author, text, version) values ($1, $2, $3, $4, 1)`,
      [flow, comment, bob, await store.vault.seal(ann, "看不懂")],
    );
    await query("update app set purge_pending = true where id = $1", [flow]);

    expect(await readApp(store, ann, flow)).toBeNull();
    expect(await readAppState(store, ann, flow)).toBeNull();
    expect(await readAppBySlug(store, "loop-flow")).toBeNull();
    expect(await readAppById(store, flow)).toBeNull();
    expect(await readApps(store, ann)).toEqual([]);
    expect(await readVersions(store, flow)).toEqual([]);
    expect(await readComments(store, flow)).toEqual([]);
    expect(await readCommentApp(store, ann, comment)).toBeNull();
    expect(await readViewers(store, flow)).toEqual([]);
  });
});
