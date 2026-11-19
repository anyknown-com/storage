import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import { endPassUse } from "./end-pass-use";
import { ann, authUse, database, goal } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";

describe("endPassUse", () => {
  it("ends a sending use with its outcome, only from sending", async () => {
    const store = await database();

    await proposePassUse(store, authUse);

    expect(await endPassUse(store, ann, goal, authUse.actionId, "done")).toBe(false);

    await approvePassUse(store.query, ann, authUse.actionId);
    await claimPassUse(store, ann, goal, authUse.actionId);

    expect(
      await endPassUse(store, ann, goal, authUse.actionId, "failed", { code: "x", body: "denied" }),
    ).toBe(true);
    expect(await endPassUse(store, ann, goal, authUse.actionId, "done")).toBe(false);
    expect(await readPassUse(store, ann, authUse.actionId)).toMatchObject({
      state: "failed",
      outcome: { code: "x", body: "denied" },
      endedAt: expect.any(Date),
    });
  });
});
