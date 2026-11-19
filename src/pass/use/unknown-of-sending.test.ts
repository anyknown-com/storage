import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import { ann, authUse, database, goal } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import { unknownOfSending } from "./unknown-of-sending";

describe("unknownOfSending", () => {
  it("keeps a use claimed under 2 minutes ago sending", async () => {
    const store = await database();

    await proposePassUse(store, authUse);
    await approvePassUse(store.query, ann, authUse.actionId);

    expect(await unknownOfSending(store.query, ann, goal, authUse.actionId)).toBeNull();

    await claimPassUse(store, ann, goal, authUse.actionId);

    expect(await unknownOfSending(store.query, ann, goal, authUse.actionId)).toBe("sending");
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("sending");
  });

  it("turns a use claimed 2 minutes ago into unknown, which is never claimed again", async () => {
    const store = await database();

    await proposePassUse(store, authUse);
    await approvePassUse(store.query, ann, authUse.actionId);
    await claimPassUse(store, ann, goal, authUse.actionId);
    await store.query("update pass_use set claimed_at = now() - interval '3 minutes'", []);

    expect(await unknownOfSending(store.query, ann, goal, authUse.actionId)).toBe("unknown");
    expect(await unknownOfSending(store.query, ann, goal, authUse.actionId)).toBeNull();
    expect((await readPassUse(store, ann, authUse.actionId))?.state).toBe("unknown");
    expect(await claimPassUse(store, ann, goal, authUse.actionId)).toEqual({
      refused: "not-open",
      state: "unknown",
    });
  });
});
