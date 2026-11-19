import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import { endPassUse } from "./end-pass-use";
import { ann, authUse, database, goal } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";

describe("endPassUse", () => {
  it("ends a sending use with its outcome, only from sending", async () => {
    const query = await database();

    await proposePassUse(query, authUse);

    expect(await endPassUse(query, ann, goal, authUse.actionId, "done")).toBe(false);

    await approvePassUse(query, ann, authUse.actionId);
    await claimPassUse(query, ann, goal, authUse.actionId);

    expect(await endPassUse(query, ann, goal, authUse.actionId, "failed", { code: "x" })).toBe(
      true,
    );
    expect(await endPassUse(query, ann, goal, authUse.actionId, "done")).toBe(false);
    expect(await readPassUse(query, ann, authUse.actionId)).toMatchObject({
      state: "failed",
      outcome: { code: "x" },
      endedAt: expect.any(Date),
    });
  });
});
