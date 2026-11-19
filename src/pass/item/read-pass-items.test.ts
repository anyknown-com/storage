import { describe, expect, it } from "vitest";
import { ann, bob, bytesOf, database, figma, githubItem, sealed } from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItems } from "./read-pass-items";

describe("readPassItems", () => {
  it("gives the sealed cards of the person in the order they were added", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);
    await insertPassItem(query, {
      personId: ann,
      itemId: figma,
      nameKey: new Uint8Array([2]),
      card: sealed(5),
      values: [],
    });
    await insertPassItem(query, { ...githubItem, personId: bob });

    const items = await readPassItems(query, ann);

    expect(items.map(({ itemId, revision, usedAt }) => ({ itemId, revision, usedAt }))).toEqual([
      { itemId: githubItem.itemId, revision: 1, usedAt: null },
      { itemId: figma, revision: 1, usedAt: null },
    ]);
    expect(items.map(({ card }) => bytesOf(card))).toEqual([githubItem.card, sealed(5)]);
  });

  it("gives an empty list to a person with no items", async () => {
    const query = await database();

    expect(await readPassItems(query, ann)).toEqual([]);
  });
});
