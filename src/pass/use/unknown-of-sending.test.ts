import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { claimPassUse } from "./claim-pass-use";
import { ann, authUse, database, goal } from "./fixture";
import { proposePassUse } from "./propose-pass-use";
import { readPassUse } from "./read-pass-use";
import { unknownOfSending } from "./unknown-of-sending";

describe("unknownOfSending", () => {
  it("turns a sending use into unknown, which is never claimed again", async () => {
    const query = await database();

    await proposePassUse(query, authUse);
    await approvePassUse(query, ann, authUse.actionId);

    expect(await unknownOfSending(query, ann, goal, authUse.actionId)).toBe(false);

    await claimPassUse(query, ann, goal, authUse.actionId);

    expect(await unknownOfSending(query, ann, goal, authUse.actionId)).toBe(true);
    expect(await unknownOfSending(query, ann, goal, authUse.actionId)).toBe(false);
    expect((await readPassUse(query, ann, authUse.actionId))?.state).toBe("unknown");
    expect(await claimPassUse(query, ann, goal, authUse.actionId)).toEqual({
      refused: "not-open",
      state: "unknown",
    });
  });
});
