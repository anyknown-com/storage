import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import { endPassUse, failPassUse } from "./end-pass-use";
import { ann, authUse, database, goal } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import type { PassUseProposal } from "./types";

const fillUse: PassUseProposal = {
  ...authUse,
  actionId: "00000000-0000-0000-0000-0000000000e3",
  kind: "fill",
  arguments: { origin: "https://example.com", tabId: "tab-1" },
};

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

describe("failPassUse", () => {
  it("fails an unclaimed fill so it cannot be claimed, and leaves other kinds alone", async () => {
    const store = await database();

    await store.query("update pass_item set ai_login_policy = 'ask'");
    await proposePassUse(store, fillUse);
    await proposePassUse(store, authUse);
    await approvePassUse(store.query, ann, fillUse.actionId);
    await approvePassUse(store.query, ann, authUse.actionId);

    expect(
      await failPassUse(store, ann, goal, fillUse.actionId, { code: "x", body: "page changed" }),
    ).toBe(true);
    expect(await readPassUse(store, ann, fillUse.actionId)).toMatchObject({
      state: "failed",
      outcome: { code: "x", body: "page changed" },
      endedAt: expect.any(Date),
    });
    expect(await claimPassUse(store, ann, goal, fillUse.actionId, "fill")).toEqual({
      refused: "not-open",
      state: "failed",
    });

    expect(await failPassUse(store, ann, goal, authUse.actionId)).toBe(false);
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("approved");
  });
});
