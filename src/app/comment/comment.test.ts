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
    const query = await withApp();
    const input = message();
    const first = await insertComment(query, input);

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
    expect(await insertComment(query, { ...input, text: "different", version: 2 })).toEqual({
      row: null,
      comment: first?.comment,
    });
    expect(await readComments(query, flow)).toEqual([first?.comment]);
    expect(await notices(query)).toHaveLength(1);
  });

  it("shows only the viewer's own comments and the owner's replies to them", async () => {
    const query = await withApp();
    const other = crypto.randomUUID();
    const mine = message();
    const theirs = message(other);

    await query("insert into person (id, email) values ($1, 'other@example.com')", [other]);
    await insertComment(query, mine);
    await insertComment(query, theirs);
    expect(await insertComment(query, { ...mine, author: other })).toBeNull();

    const reply = { ...frame(), commentId: mine.id, text: "I can do that" };

    expect(await insertReply(query, reply)).toBe("written");
    expect(await insertReply(query, { ...reply, text: "Different reply" })).toBe("known");
    expect(
      await insertReply(query, { ...frame(), commentId: crypto.randomUUID(), text: "No parent" }),
    ).toBeNull();
    await insertReply(query, { ...frame(), commentId: theirs.id, text: "Thanks" });
    await appendFeedback(query, {
      ...frame(),
      version: 1,
      text: "Owner only",
      target: { kind: "page" },
    });

    const visible = await readComments(query, flow, bob);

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
    expect(await readComments(query, flow)).toHaveLength(5);
  });

  it("adopts into an input without a new comment, and returns the input on replay", async () => {
    const query = await withApp();
    const comment = message();
    const adoption = { ...frame(), commentId: comment.id, text: "" };

    await insertComment(query, comment);

    const result = await adoptComment(query, adoption);

    expect(result).toMatchObject({
      known: false,
      row: {
        kind: "input",
        id: adoption.frameId,
        itemId: goal,
        body: { text: "", app: { appId: flow, version: 1, comment: comment.id } },
      },
    });
    expect(await readComments(query, flow)).toEqual([
      expect.objectContaining({ id: comment.id, adoptedSeq: result?.row.seq }),
    ]);
    expect(await adoptComment(query, { ...adoption, text: "changed" })).toEqual({
      known: true,
      row: result?.row,
    });
    expect(await query("select kind from app_receipt")).toEqual([{ kind: "app-adopt" }]);
    expect(await query("select id from thread where kind = 'input'")).toEqual([
      { id: adoption.frameId },
    ]);
  });

  it("stores owner feedback with its input seq and does not repeat it on replay", async () => {
    const query = await withApp();
    const feedback = { ...frame(), version: 1, text: "Change this", target: { kind: "page" } };
    const result = await appendFeedback(query, feedback);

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
    expect(await appendFeedback(query, feedback)).toEqual({ known: true, row: result?.row });
    expect(await readComments(query, flow)).toEqual([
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

  it("toggles resolution without letting an old frame undo a later change", async () => {
    const query = await withApp();
    const comment = message();
    const resolve = { ...frame(), commentId: comment.id, resolved: true };

    await insertComment(query, comment);
    expect(await resolveComment(query, resolve)).toBe("written");
    expect((await readComments(query, flow))[0]?.resolvedAt).toBeInstanceOf(Date);
    expect(await resolveComment(query, { ...resolve, ...frame(), resolved: false })).toBe(
      "written",
    );
    expect(await resolveComment(query, resolve)).toBe("known");
    expect((await readComments(query, flow))[0]?.resolvedAt).toBeNull();
  });

  it("refuses the 51st comment in a UTC day but still replays accepted IDs", async () => {
    const query = await withApp();
    const input = message();
    const first = await insertComment(query, input);

    for (let number = 2; number <= 50; number++) {
      expect((await insertComment(query, message()))?.comment.number).toBe(number);
    }

    expect(await insertComment(query, message())).toBeNull();
    expect(await insertComment(query, input)).toEqual({ comment: first?.comment, row: null });
    expect(await notices(query)).toHaveLength(50);

    await query("update app_comment set created_at = created_at - interval '1 day' where id = $1", [
      input.id,
    ]);
    expect((await insertComment(query, message()))?.comment.number).toBe(51);
  });

  it("writes nothing for an app that waits to be purged", async () => {
    const query = await withApp();

    await query("update app set purge_pending = true where id = $1", [flow]);

    const next = { personId: ann, appId: flow, base: 1, manifest: manifest("b"), note: "v2" };

    expect(await insertComment(query, message())).toBeNull();
    expect(
      await appendFeedback(query, {
        ...frame(),
        version: 1,
        text: "藍色",
        target: { kind: "page" },
      }),
    ).toBeNull();
    expect(
      await publishVersion(query, { ...next, resolves: [] }, { id: crypto.randomUUID() }),
    ).toBeNull();
    expect(await query("select kind from thread where person_id = $1", [ann])).toEqual([
      { kind: "outline" },
      { kind: "app" },
    ]);
  });
});
