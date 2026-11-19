import { describe, expect, it } from "vitest";
import { ann, authUse, bob, database, provisionUse } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";

describe("readPassUse", () => {
  it("reads the stored use of the person, or null", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await proposePassUse(query, provisionUse);

    expect(await readPassUse(query, ann, authUse.actionId)).toEqual({
      ...authUse,
      state: "proposed",
      with: null,
      createdAt: expect.any(Date),
      endedAt: null,
      outcome: null,
    });
    expect((await readPassUse(query, ann, provisionUse.actionId))?.with).toEqual(provisionUse.with);
    expect(await readPassUse(query, bob, authUse.actionId)).toBeNull();
  });
});
