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
    const query = await withApp();

    expect(await readApp(query, ann, flow)).toMatchObject({ id: flow, slug: "loop-flow" });
    expect(await readApp(query, bob, flow)).toBeNull();
    expect(await readApp(query, ann, crypto.randomUUID())).toBeNull();
  });

  it("reads an app as gone, with its versions, comments and viewers, once its purge is pending", async () => {
    const query = await withApp();

    await query("insert into app_viewer (app_id, email) values ($1, 'bob@example.com')", [flow]);
    await query(
      `insert into app_comment (app_id, id, author, text, version) values ($1, $2, $3, '看不懂', 1)`,
      [flow, comment, bob],
    );
    await query("update app set purge_pending = true where id = $1", [flow]);

    expect(await readApp(query, ann, flow)).toBeNull();
    expect(await readAppState(query, ann, flow)).toBeNull();
    expect(await readAppBySlug(query, "loop-flow")).toBeNull();
    expect(await readAppById(query, flow)).toBeNull();
    expect(await readApps(query, ann)).toEqual([]);
    expect(await readVersions(query, flow)).toEqual([]);
    expect(await readComments(query, flow)).toEqual([]);
    expect(await readCommentApp(query, ann, comment)).toBeNull();
    expect(await readViewers(query, flow)).toEqual([]);
  });
});
