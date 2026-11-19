import { describe, expect, it } from "vitest";
import { purgePerson } from "../purge/person/purge-person";
import { deletePersonKeys } from "./delete-person-keys";
import { ann, bob, database, keyOf } from "./fixture";
import { insertDataKey } from "./insert-data-key";
import { readDataKeys } from "./read-data-keys";

describe("deletePersonKeys", () => {
  it("deletes every key of a purged person, can run again, and keeps another person's keys", async () => {
    const query = await database();

    await insertDataKey(query, { personId: ann, ...keyOf(1, 1) });
    await insertDataKey(query, { personId: ann, ...keyOf(2, 2) });
    await insertDataKey(query, { personId: bob, ...keyOf(1, 3) });
    await purgePerson(query, ann);

    await deletePersonKeys(query, ann);
    await deletePersonKeys(query, ann);

    expect(await readDataKeys(query, ann)).toEqual([]);
    expect(await readDataKeys(query, bob)).toEqual([keyOf(1, 3)]);
  });

  it("keeps the keys while the person row still exists", async () => {
    const query = await database();

    await insertDataKey(query, { personId: ann, ...keyOf(1, 1) });
    await deletePersonKeys(query, ann);

    expect(await readDataKeys(query, ann)).toEqual([keyOf(1, 1)]);
  });
});
