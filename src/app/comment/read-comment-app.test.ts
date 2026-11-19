import { expect, it } from "vitest";
import { ann, bob, flow, withApp } from "../fixture";
import { insertComment } from "./insert-comment";
import { readCommentApp } from "./read-comment-app";

it("finds the app of a comment only for the app's owner", async () => {
  const query = await withApp();
  const id = crypto.randomUUID();

  await insertComment(query, { appId: flow, id, author: bob, text: "Hi", version: 1 });

  expect(await readCommentApp(query, ann, id)).toBe(flow);
  expect(await readCommentApp(query, bob, id)).toBeNull();
  expect(await readCommentApp(query, ann, crypto.randomUUID())).toBeNull();
});
