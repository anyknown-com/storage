import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { ann, authUse, bob, closePerson, database } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";

describe("approvePassUse", () => {
  it("approves a proposed use of the same person once", async () => {
    const query = await database();

    await proposePassUse(query, authUse);

    expect(await approvePassUse(query, bob, authUse.actionId)).toBe(false);
    expect(await approvePassUse(query, ann, authUse.actionId)).toBe(true);
    expect(await approvePassUse(query, ann, authUse.actionId)).toBe(false);
    expect((await readPassUse(query, ann, authUse.actionId))?.state).toBe("approved");
  });

  it("approves nothing for a person being deleted", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await closePerson(query, ann);

    expect(await approvePassUse(query, ann, authUse.actionId)).toBe(false);
    expect((await readPassUse(query, ann, authUse.actionId))?.state).toBe("proposed");
  });
});
