import { describe, expect, it } from "vitest";
import { approvePassUse } from "./approve-pass-use";
import { ann, authUse, closePerson, database, provisionUse } from "./fixture";
import { proposePassUse } from "./propose-pass-use";

describe("proposePassUse", () => {
  it("stores a use once and returns the stored state for the same arguments", async () => {
    const store = await database();

    expect(await proposePassUse(store, authUse)).toEqual({ state: "proposed" });
    expect(await proposePassUse(store, provisionUse)).toEqual({ state: "proposed" });

    await approvePassUse(store.query, ann, authUse.actionId);

    expect(
      await proposePassUse(store, {
        ...authUse,
        arguments: { url: "https://api.example.com/me", method: "GET" },
      }),
    ).toEqual({ state: "approved" });
  });

  it("refuses other arguments for the same action", async () => {
    const store = await database();

    for (const use of [authUse, provisionUse]) await proposePassUse(store, use);

    expect(
      await proposePassUse(store, {
        ...authUse,
        arguments: { method: "GET", url: "https://api.example.com/other" },
      }),
    ).toBe("conflict");
    expect(
      await proposePassUse(store, {
        ...provisionUse,
        with: { itemId: provisionUse.itemId, revision: 1, field: "token" },
      }),
    ).toBe("conflict");
  });

  it("stores nothing for a person being deleted", async () => {
    const store = await database();

    await closePerson(store, ann);

    expect(await proposePassUse(store, authUse)).toBe("closed");
    expect(await store.query("select 1 from pass_use")).toEqual([]);
  });
});
