import { describe, expect, it } from "vitest";
import { ann, bob, bytesOf, database, githubItem } from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItem } from "./read-pass-item";

describe("readPassItem", () => {
  it("gives the sealed card of one item and null for another person", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    const item = await readPassItem(query, ann, githubItem.itemId);

    expect(item).toMatchObject({ itemId: githubItem.itemId, revision: 1, usedAt: null });
    expect(bytesOf(item!.card)).toEqual(githubItem.card);
    expect(await readPassItem(query, bob, githubItem.itemId)).toBeNull();
  });
});
