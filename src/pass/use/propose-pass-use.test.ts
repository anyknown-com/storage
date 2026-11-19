import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { ann, authUse, closePerson, database, provisionUse } from "./fixture";
import { proposePassUse } from "./propose-pass-use";

describe("proposePassUse", () => {
  it("stores a use once and returns the stored state for the same arguments", async () => {
    const query = await database();

    expect(await proposePassUse(query, authUse)).toEqual({ state: "proposed" });
    expect(await proposePassUse(query, provisionUse)).toEqual({ state: "proposed" });

    await approvePassUse(query, ann, authUse.actionId);

    expect(
      await proposePassUse(query, {
        ...authUse,
        arguments: { url: "https://api.example.com/me", method: "GET" },
      }),
    ).toEqual({ state: "approved" });
  });

  it("refuses other arguments for the same action", async () => {
    const query = await database();

    for (const use of [authUse, provisionUse]) await proposePassUse(query, use);

    expect(
      await proposePassUse(query, {
        ...authUse,
        arguments: { method: "GET", url: "https://api.example.com/other" },
      }),
    ).toBe("conflict");
    expect(
      await proposePassUse(query, {
        ...provisionUse,
        with: { itemId: provisionUse.itemId, revision: 1, field: "token" },
      }),
    ).toBe("conflict");
  });

  it("stores nothing for a person being deleted", async () => {
    const query = await database();

    await closePerson(query, ann);

    expect(await proposePassUse(query, authUse)).toBe("closed");
    expect(await query("select 1 from pass_use")).toEqual([]);
  });
});
