import { describe, expect, it } from "vitest";
import { ann, bob, flow, withApp } from "./fixture";
import { readAppState } from "./read-app-state";

const comment = "00000000-0000-0000-0000-0000000000d1";
const reply = "00000000-0000-0000-0000-0000000000d2";

describe("readAppState", () => {
  it("reads visibility, versions, viewers and the resolved state of comments", async () => {
    const store = await withApp();
    const { query } = store;

    await query(
      `insert into app_viewer (app_id, email, seen_at) values
         ($1, 'bob@example.com', now()), ($1, 'cy@example.com', null)`,
      [flow],
    );
    await query(
      `insert into app_comment (app_id, id, number, author, parent_id, text, version, resolved_at)
       values ($1, $2, 1, $3, null, $6, 1, now()), ($1, $4, null, $5, $2, $7, 1, null)`,
      [
        flow,
        comment,
        bob,
        reply,
        ann,
        await store.vault.seal(ann, "第 6 步看不懂"),
        await store.vault.seal(ann, "改好了"),
      ],
    );

    expect(await readAppState(store, ann, flow)).toEqual({
      id: flow,
      visibility: "private",
      version: 1,
      sharedVersion: null,
      viewers: [
        { email: "bob@example.com", seenAt: expect.any(Date), signedIn: true },
        { email: "cy@example.com", seenAt: null, signedIn: false },
      ],
      comments: [
        { id: comment, resolved: true, fixedInVersion: null, delivered: false },
        { id: reply, resolved: false, fixedInVersion: null, delivered: false },
      ],
    });
    expect(await readAppState(store, bob, flow)).toBeNull();
  });
});
