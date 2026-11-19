import { describe, expect, it } from "vitest";
import { admitUsage } from "./admit-usage";
import { annOwners, caps, database } from "./fixture";
import { readUsage } from "./read-usage";
import { settleUsage } from "./settle-usage";

describe("settleUsage", () => {
  it("gives back the unused part on both rows", async () => {
    const query = await database();
    const reservation = await admitUsage(query, annOwners, "model", 400_000, caps);

    await settleUsage(query, reservation!, 150_000);

    expect(await readUsage(query, annOwners.person)).toEqual([{ kind: "model", amount: 150_000 }]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 150_000 }]);
  });

  it("never goes below 0", async () => {
    const query = await database();
    const reservation = await admitUsage(query, annOwners, "model", 400_000, caps);

    await settleUsage(query, reservation!, 0);
    await settleUsage(query, reservation!, 0);

    expect(await readUsage(query, annOwners.person)).toEqual([{ kind: "model", amount: 0 }]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 0 }]);
  });

  it("keeps the whole reservation when the usage is missing", async () => {
    const query = await database();
    const reservation = await admitUsage(query, annOwners, "model", 400_000, caps);

    await settleUsage(query, reservation!, null);

    expect(await readUsage(query, annOwners.person)).toEqual([{ kind: "model", amount: 400_000 }]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 400_000 }]);
  });
});
