import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { ann, authUse, bob, closePerson, database } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";

describe("approvePassUse", () => {
  it("approves a proposed use of the same person once", async () => {
    const store = await database();

    await proposePassUse(store, authUse);

    expect(await approvePassUse(store.query, bob, authUse.actionId)).toBe(false);
    expect(await approvePassUse(store.query, ann, authUse.actionId)).toBe(true);
    expect(await approvePassUse(store.query, ann, authUse.actionId)).toBe(false);
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("approved");
  });

  it("approves nothing for a person being deleted", async () => {
    const store = await database();

    await proposePassUse(store, authUse);
    await closePerson(store, ann);

    expect(await approvePassUse(store.query, ann, authUse.actionId)).toBe(false);
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("proposed");
  });
});
