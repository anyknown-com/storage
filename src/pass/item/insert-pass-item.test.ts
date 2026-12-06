import { describe, expect, it } from "vitest";
import {
  ann,
  bob,
  bytesOf,
  closePerson,
  database,
  figma,
  githubItem,
  storedValues,
} from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItem } from "./read-pass-item";

describe("insertPassItem", () => {
  it("stores the card at revision 1 with its values and the self_only policy", async () => {
    const query = await database();

    expect(await insertPassItem(query, githubItem)).toEqual({ revision: 1 });

    const stored = await readPassItem(query, ann, githubItem.itemId);

    expect(stored).toMatchObject({
      itemId: githubItem.itemId,
      revision: 1,
      aiLoginPolicy: "self_only",
      usedAt: null,
    });
    expect(bytesOf(stored!.card)).toEqual(githubItem.card);
    expect(await storedValues(query, ann, githubItem.itemId)).toEqual(githubItem.values);
  });

  it("stores the AI login policy it is given", async () => {
    const query = await database();

    await insertPassItem(query, { ...githubItem, aiLoginPolicy: "auto_fill" });

    expect((await readPassItem(query, ann, githubItem.itemId))?.aiLoginPolicy).toBe("auto_fill");
  });

  it("is name-taken and stores nothing when the person already has the name", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(await insertPassItem(query, { ...githubItem, itemId: figma })).toBe("name-taken");
    expect(await readPassItem(query, ann, figma)).toBeNull();
    expect(await storedValues(query, ann, figma)).toEqual([]);
  });

  it("stores the same name for another person", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(await insertPassItem(query, { ...githubItem, personId: bob })).toEqual({ revision: 1 });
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
