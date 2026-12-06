import { describe, expect, it } from "vitest";
import {
  ann,
  bytesOf,
  closePerson,
  database,
  figma,
  githubItem,
  sealed,
  storedValues,
} from "./fixture";
import { insertPassItem } from "./insert-pass-item";
import { readPassItem } from "./read-pass-item";
import { updatePassItem } from "./update-pass-item";

const change = {
  personId: ann,
  itemId: githubItem.itemId,
  fromRevision: 1,
  nameKey: new Uint8Array([9]),
  card: sealed(9),
  values: [
    { field: "password", value: sealed(10) },
    { field: "otp", value: sealed(11) },
  ],
};

describe("updatePassItem", () => {
  it("advances the revision, stores the new card and replaces all values", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(await updatePassItem(query, change)).toEqual({ revision: 2 });

    const stored = await readPassItem(query, ann, githubItem.itemId);

    expect(stored?.revision).toBe(2);
    expect(bytesOf(stored!.card)).toEqual(change.card);
    expect(await storedValues(query, ann, githubItem.itemId)).toEqual([
      { field: "otp", value: sealed(11) },
      { field: "password", value: sealed(10) },
    ]);
  });

  it("changes the AI login policy, and keeps it when the change gives none", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);
    await updatePassItem(query, { ...change, aiLoginPolicy: "ask" });

    expect((await readPassItem(query, ann, githubItem.itemId))?.aiLoginPolicy).toBe("ask");

    await updatePassItem(query, { ...change, fromRevision: 2 });

    expect((await readPassItem(query, ann, githubItem.itemId))?.aiLoginPolicy).toBe("ask");
  });

  it("is stale and changes nothing when the revision moved", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);
    await updatePassItem(query, change);

    expect(await updatePassItem(query, { ...change, card: sealed(20), values: [] })).toBe("stale");
    expect((await readPassItem(query, ann, githubItem.itemId))?.revision).toBe(2);
    expect(await storedValues(query, ann, githubItem.itemId)).toHaveLength(2);
  });

  it("is name-taken and changes nothing when another item has the name", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);
    await insertPassItem(query, { ...githubItem, itemId: figma, nameKey: new Uint8Array([2]) });

    expect(
      await updatePassItem(query, { ...change, itemId: figma, nameKey: githubItem.nameKey }),
    ).toBe("name-taken");
    expect((await readPassItem(query, ann, figma))?.revision).toBe(1);
  });

  it("keeps its own name", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(await updatePassItem(query, { ...change, nameKey: githubItem.nameKey })).toEqual({
      revision: 2,
    });
  });

  it("is stale for an item of another person", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);

    expect(
      await updatePassItem(query, { ...change, personId: "00000000-0000-0000-0000-000000000002" }),
    ).toBe("stale");
  });

  it("fails after the person is marked for deletion", async () => {
    const query = await database();

    await insertPassItem(query, githubItem);
    await closePerson(query, ann);

    await expect(updatePassItem(query, change)).rejects.toThrow("pass_person_closed");
    expect((await readPassItem(query, ann, githubItem.itemId))?.revision).toBe(1);
  });
});
