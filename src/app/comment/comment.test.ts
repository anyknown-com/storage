import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { ann, bob, flow, goal, manifest, withApp } from "../fixture";
import { publishVersion } from "../publish-version";
import { adoptComment } from "./adopt-comment";
import { appendFeedback } from "./append-feedback";
import { insertComment } from "./insert-comment";
import { insertReply } from "./insert-reply";
import { readComments } from "./read-comments";
import { resolveComment } from "./resolve-comment";

const frame = () => ({ personId: ann, appId: flow, frameId: crypto.randomUUID() });

const message = (author = bob) => ({
  appId: flow,
  id: crypto.randomUUID(),
  author,
  text: "Please change this",
  version: 1,
  target: { kind: "page" },
  targetLabel: { kind: "page" },
});

const notices = (query: Query) => query("select body from thread where kind = 'comment'");

describe("app comments", () => {
  it("replays the stored comment without a second numbered row or thread notice", async () => {
    const store = await withApp();
    const { query } = store;
    const input = message();
    const first = await insertComment(store, input);

    expect(first?.comment).toMatchObject({
      id: input.id,
      number: 1,
      author: bob,
      target: input.target,
    });
    expect(first?.row).toMatchObject({
      kind: "comment",
      personId: ann,
      itemId: null,
      runId: null,
      body: {
        appId: flow,
        title: "loop 流程圖",
        commentId: input.id,
        number: 1,
        author: "Bob@Example.com",
        target: { kind: "page" },
        version: 1,
      },
    });
    expect(await insertComment(store, { ...input, text: "different", version: 2 })).toEqual({
      row: null,
      comment: first?.comment,
    });
    expect(await readComments(store, flow)).toEqual([first?.comment]);
    expect(await notices(query)).toHaveLength(1);
  });

  it("shows only the viewer's own comments and the owner's replies to them", async () => {
    const store = await withApp();
    const { query } = store;
    const other = crypto.randomUUID();
    const mine = message();
    const theirs = message(other);

    await query("insert into person (id, email) values ($1, 'other@example.com')", [other]);
    await insertComment(store, mine);
    await insertComment(store, theirs);
    expect(await insertComment(store, { ...mine, author: other })).toBeNull();

    const reply = { ...frame(), commentId: mine.id, text: "I can do that" };

    expect(await insertReply(store, reply)).toBe("written");
    expect(await insertReply(store, { ...reply, text: "Different reply" })).toBe("known");
    expect(
      await insertReply(store, { ...frame(), commentId: crypto.randomUUID(), text: "No parent" }),
    ).toBeNull();
    await insertReply(store, { ...frame(), commentId: theirs.id, text: "Thanks" });
    await appendFeedback(store, {
      ...frame(),
      version: 1,
      text: "Owner only",
      target: { kind: "page" },
    });

    const visible = await readComments(store, flow, bob);

    expect(visible).toHaveLength(2);
    expect(visible).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: mine.id }),
        expect.objectContaining({
          id: reply.frameId,
          author: ann,
          parentId: mine.id,
          number: null,
          text: reply.text,
        }),
      ]),
    );
    expect(await readComments(store, flow)).toHaveLength(5);
  });

  it("adopts into an input without a new comment, and returns the input on replay", async () => {
    const store = await withApp();
    const { query } = store;
    const comment = message();
    const adoption = { ...frame(), commentId: comment.id, text: "" };

    await insertComment(store, comment);

    const result = await adoptComment(store, adoption);

    expect(result).toMatchObject({
      known: false,
      row: {
        kind: "input",
        id: adoption.frameId,
        itemId: goal,
        body: { text: "", app: { appId: flow, version: 1, comment: comment.id } },
      },
    });
    expect(await readComments(store, flow)).toEqual([
      expect.objectContaining({ id: comment.id, adoptedSeq: result?.row.seq }),
    ]);
    expect(await adoptComment(store, { ...adoption, text: "changed" })).toEqual({
      known: true,
      row: result?.row,
    });
    expect(await query("select kind from app_receipt")).toEqual([{ kind: "app-adopt" }]);
    expect(await query("select id from thread where kind = 'input'")).toEqual([
      { id: adoption.frameId },
    ]);
  });

  it("stores owner feedback with its input seq and does not repeat it on replay", async () => {
    const store = await withApp();
    const { query } = store;
    const feedback = { ...frame(), version: 1, text: "Change this", target: { kind: "page" } };
    const result = await appendFeedback(store, feedback);

    expect(result).toMatchObject({
      known: false,
      row: {
        kind: "input",
        itemId: goal,
        body: {
          text: feedback.text,
          app: { appId: flow, version: 1, target: feedback.target },
        },
      },
    });
    expect(await appendFeedback(store, feedback)).toEqual({ known: true, row: result?.row });
    expect(await readComments(store, flow)).toEqual([
      expect.objectContaining({
        id: feedback.frameId,
        author: ann,
        text: feedback.text,
        number: 1,
        inputSeq: result?.row.seq,
      }),
    ]);
    expect(await query("select kind from app_receipt")).toEqual([{ kind: "app-feedback" }]);
  });

  it("stores a comment of 2000 characters", async () => {
    const store = await withApp();
    const input = { ...message(), text: "改".repeat(2000) };

    await insertComment(store, input);

    expect((await readComments(store, flow))[0]?.text).toBe(input.text);
  });

  it("toggles resolution without letting an old frame undo a later change", async () => {
    const store = await withApp();
    const comment = message();
    const resolve = { ...frame(), commentId: comment.id, resolved: true };

    await insertComment(store, comment);
    expect(await resolveComment(store, resolve)).toBe("written");
    expect((await readComments(store, flow))[0]?.resolvedAt).toBeInstanceOf(Date);
    expect(await resolveComment(store, { ...resolve, ...frame(), resolved: false })).toBe(
      "written",
    );
    expect(await resolveComment(store, resolve)).toBe("known");
    expect((await readComments(store, flow))[0]?.resolvedAt).toBeNull();
  });

  it("refuses the 51st comment in a UTC day but still replays accepted IDs", async () => {
    const store = await withApp();
    const { query } = store;
    const input = message();
    const first = await insertComment(store, input);

    for (let number = 2; number <= 50; number++) {
      expect((await insertComment(store, message()))?.comment.number).toBe(number);
    }

    expect(await insertComment(store, message())).toBeNull();
    expect(await insertComment(store, input)).toEqual({ comment: first?.comment, row: null });
    expect(await notices(query)).toHaveLength(50);

    await query("update app_comment set created_at = created_at - interval '1 day' where id = $1", [
      input.id,
    ]);
    expect((await insertComment(store, message()))?.comment.number).toBe(51);
  });

  it("writes nothing for an app that waits to be purged", async () => {
    const store = await withApp();
    const { query } = store;

    await query("update app set purge_pending = true where id = $1", [flow]);

    const next = { personId: ann, appId: flow, base: 1, manifest: manifest("b"), note: "v2" };

    expect(await insertComment(store, message())).toBeNull();
    expect(
      await appendFeedback(store, {
        ...frame(),
        version: 1,
        text: "藍色",
        target: { kind: "page" },
      }),
    ).toBeNull();
    expect(
      await publishVersion(store, { ...next, resolves: [] }, { id: crypto.randomUUID() }),
    ).toBeNull();
    expect(await query("select kind from thread where person_id = $1", [ann])).toEqual([
      { kind: "outline" },
      { kind: "app" },
    ]);
  });
});
