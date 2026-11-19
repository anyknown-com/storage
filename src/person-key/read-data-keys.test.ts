import { describe, expect, it } from "vitest";
import { purgePerson } from "../purge/person/purge-person";
import { ann, bob, database, keyOf } from "./fixture";
import { insertDataKey } from "./insert-data-key";
import { readDataKeys } from "./read-data-keys";

describe("readDataKeys", () => {
  it("returns every key of the person, lowest number first, and none of another person", async () => {
    const query = await database();

    await insertDataKey(query, { personId: ann, ...keyOf(2, 2) });
    await insertDataKey(query, { personId: ann, ...keyOf(1, 1) });
    await insertDataKey(query, { personId: bob, ...keyOf(1, 3) });

    expect(await readDataKeys(query, ann)).toEqual([keyOf(1, 1), keyOf(2, 2)]);
    expect(await readDataKeys(query, bob)).toEqual([keyOf(1, 3)]);
  });

  it("still returns the keys after the person is purged, for the last step to delete", async () => {
    const query = await database();

    await insertDataKey(query, { personId: ann, ...keyOf(1, 1) });
    await purgePerson(query, ann);

    expect(await query("select id from person")).toEqual([{ id: bob }]);
    expect(await readDataKeys(query, ann)).toEqual([keyOf(1, 1)]);
  });
});
