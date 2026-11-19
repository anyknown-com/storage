import { describe, expect, it } from "vitest";
import { ann, database, keyOf } from "./fixture";
import { insertDataKey } from "./insert-data-key";
import { readDataKeys } from "./read-data-keys";

describe("insertDataKey", () => {
  it("keeps the first key when two first requests insert the same number", async () => {
    const query = await database();

    await insertDataKey(query, { personId: ann, ...keyOf(1, 1) });
    await insertDataKey(query, { personId: ann, ...keyOf(1, 2) });

    expect(await readDataKeys(query, ann)).toEqual([keyOf(1, 1)]);
  });

  it("refuses a key number below 1", async () => {
    const query = await database();

    await expect(insertDataKey(query, { personId: ann, ...keyOf(0, 1) })).rejects.toThrow(
      /person_key_n_positive/,
    );
  });
});
