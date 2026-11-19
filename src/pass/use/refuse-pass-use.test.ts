import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { ann, authUse, bob, database } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import { refusePassUse } from "./refuse-pass-use";

describe("refusePassUse", () => {
  it("ends a proposed use of the same person as refused", async () => {
    const store = await database();

    await proposePassUse(store, authUse);

    expect(await refusePassUse(store.query, bob, authUse.actionId)).toBe(false);
    expect(await refusePassUse(store.query, ann, authUse.actionId)).toBe(true);
    expect(await approvePassUse(store.query, ann, authUse.actionId)).toBe(false);
    expect(await readPassUse(store, ann, authUse.actionId)).toMatchObject({
      state: "refused",
      endedAt: expect.any(Date),
    });
  });
});
