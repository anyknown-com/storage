import { describe, expect, it } from "vitest";
import { admitUsage } from "./admit-usage";
import { annOwners, caps, database } from "./fixture";
import { readUsage } from "./read-usage";
import { settleUsage } from "./settle-usage";

describe("settleUsage", () => {
  it("gives back the unused part on both rows", async () => {
    const store = await database();
    const reservation = await admitUsage(store, annOwners, "model", 400_000, caps);

    await settleUsage(store, reservation!, 150_000);

    expect(await readUsage(store, annOwners.person)).toEqual([{ kind: "model", amount: 150_000 }]);
    expect(await readUsage(store, "platform")).toEqual([{ kind: "model", amount: 150_000 }]);
  });

  it("never goes below 0", async () => {
    const store = await database();
    const reservation = await admitUsage(store, annOwners, "model", 400_000, caps);

    await settleUsage(store, reservation!, 0);
    await settleUsage(store, reservation!, 0);

    expect(await readUsage(store, annOwners.person)).toEqual([{ kind: "model", amount: 0 }]);
    expect(await readUsage(store, "platform")).toEqual([{ kind: "model", amount: 0 }]);
  });
});
