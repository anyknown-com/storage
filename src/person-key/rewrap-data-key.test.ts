import { describe, expect, it } from "vitest";
import { ann, bob, database, keyOf } from "./fixture";
import { insertDataKey } from "./insert-data-key";
import { readDataKeys } from "./read-data-keys";
import { rewrapDataKey } from "./rewrap-data-key";

describe("rewrapDataKey", () => {
  it("replaces the wrap of one key number and keeps every other key", async () => {
    const query = await database();

    await insertDataKey(query, { personId: ann, ...keyOf(1, 1) });
    await insertDataKey(query, { personId: ann, ...keyOf(2, 2) });
    await insertDataKey(query, { personId: bob, ...keyOf(1, 3) });

    await rewrapDataKey(query, { personId: ann, ...keyOf(1, 4) });

    expect(await readDataKeys(query, ann)).toEqual([keyOf(1, 4), keyOf(2, 2)]);
    expect(await readDataKeys(query, bob)).toEqual([keyOf(1, 3)]);
  });
});
