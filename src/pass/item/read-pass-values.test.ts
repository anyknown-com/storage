import { describe, expect, it } from "vitest";
import { ann, bob, bytesOf, database, figma, githubItem } from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassValues } from "./read-pass-values";

describe("readPassValues", () => {
  it("gives the sealed values of one item of the person", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    const values = await readPassValues(query, ann, githubItem.itemId);

    expect(values.map(({ field, value }) => ({ field, value: bytesOf(value) }))).toEqual(
      githubItem.values,
    );
  });

  it("gives nothing for another person or another item", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(await readPassValues(query, bob, githubItem.itemId)).toEqual([]);
    expect(await readPassValues(query, ann, figma)).toEqual([]);
  });
});
