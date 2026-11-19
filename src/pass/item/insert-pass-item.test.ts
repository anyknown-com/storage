import { describe, expect, it } from "vitest";
import { ann, bytesOf, closePerson, database, githubItem, storedValues } from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItem } from "./read-pass-item";

describe("insertPassItem", () => {
  it("stores the card at revision 1 with its values", async () => {
    const query = await database();

    expect(await insertPassItem(query, githubItem)).toEqual({ revision: 1 });

    const stored = await readPassItem(query, ann, githubItem.itemId);

    expect(stored).toMatchObject({ itemId: githubItem.itemId, revision: 1, usedAt: null });
    expect(bytesOf(stored!.card)).toEqual(githubItem.card);
    expect(await storedValues(query, ann, githubItem.itemId)).toEqual(githubItem.values);
  });

  it("fails and stores nothing after the person is marked for deletion", async () => {
    const query = await database();

    await closePerson(query, ann);

    await expect(insertPassItem(query, githubItem)).rejects.toThrow("pass_person_closed");
    expect(await query("select 1 from pass_item")).toEqual([]);
    expect(await query("select 1 from pass_value")).toEqual([]);
  });

  it("fails for a person who does not exist", async () => {
    const query = await database();

    await expect(
      insertPassItem(query, { ...githubItem, personId: "00000000-0000-0000-0000-0000000000ee" }),
    ).rejects.toThrow("pass_person_closed");
  });
});
