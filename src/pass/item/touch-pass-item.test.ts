import { describe, expect, it } from "vitest";
import { ann, bob, closePerson, database, githubItem } from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItem } from "./read-pass-item";
import { touchPassItem } from "./touch-pass-item";

describe("touchPassItem", () => {
  it("sets the last use and keeps the revision", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(await touchPassItem(query, ann, githubItem.itemId)).toBe(true);
    expect(await readPassItem(query, ann, githubItem.itemId)).toMatchObject({
      revision: 1,
      usedAt: expect.any(Date),
    });
    expect(await touchPassItem(query, bob, githubItem.itemId)).toBe(false);
  });

  it("fails after the person is marked for deletion", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);
    await closePerson(query, ann);

    await expect(touchPassItem(query, ann, githubItem.itemId)).rejects.toThrow(
      "pass_person_closed",
    );
  });
});
