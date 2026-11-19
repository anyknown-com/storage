import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { ann, authUse, bob, database } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import { refusePassUse } from "./refuse-pass-use";

describe("refusePassUse", () => {
  it("ends a proposed use of the same person as refused", async () => {
    const query = await database();

    await proposePassUse(query, authUse);

    expect(await refusePassUse(query, bob, authUse.actionId)).toBe(false);
    expect(await refusePassUse(query, ann, authUse.actionId)).toBe(true);
    expect(await approvePassUse(query, ann, authUse.actionId)).toBe(false);
    expect(await readPassUse(query, ann, authUse.actionId)).toMatchObject({
      state: "refused",
      endedAt: expect.any(Date),
    });
  });
});
