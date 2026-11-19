import { describe, expect, it } from "vitest";
import { admitUsage } from "./admit-usage";
import { annOwners, bobOwners, caps, database } from "./fixture";
import { readUsage } from "./read-usage";

describe("admitUsage", () => {
  it("adds the amount to the person row and the platform row", async () => {
    const query = await database();

    const first = await admitUsage(query, annOwners, "model", 300_000, caps);

    await admitUsage(query, annOwners, "model", 200_000, caps);

    expect(first).toMatchObject({ owners: annOwners, kind: "model", amount: 300_000 });
    expect(first?.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await readUsage(query, annOwners.person)).toEqual([{ kind: "model", amount: 500_000 }]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 500_000 }]);
  });

  it("never passes the person cap with two admissions at once", async () => {
    const query = await database();

    const admitted = await Promise.all([
      admitUsage(query, annOwners, "model", 600_000, caps),
      admitUsage(query, annOwners, "model", 600_000, caps),
    ]);

    expect(admitted.filter(Boolean)).toHaveLength(1);
    expect(await readUsage(query, annOwners.person)).toEqual([{ kind: "model", amount: 600_000 }]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 600_000 }]);
  });

  it("never passes the platform cap with two admissions at once", async () => {
    const query = await database();

    const admitted = await Promise.all([
      admitUsage(query, annOwners, "model", 800_000, caps),
      admitUsage(query, bobOwners, "model", 800_000, caps),
    ]);

    expect(admitted.filter(Boolean)).toHaveLength(1);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 800_000 }]);
    expect([
      ...(await readUsage(query, annOwners.person)),
      ...(await readUsage(query, bobOwners.person)),
    ]).toEqual([{ kind: "model", amount: 800_000 }]);
  });

  it("changes neither row when the person cap refuses", async () => {
    const query = await database();

    await admitUsage(query, annOwners, "model", 900_000, caps);

    expect(await admitUsage(query, annOwners, "model", 200_000, caps)).toBeNull();
    expect(await readUsage(query, annOwners.person)).toEqual([{ kind: "model", amount: 900_000 }]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 900_000 }]);
  });

  it("changes neither row when the platform cap refuses", async () => {
    const query = await database();

    await admitUsage(query, annOwners, "model", 900_000, caps);

    expect(await admitUsage(query, bobOwners, "model", 700_000, caps)).toBeNull();
    expect(await readUsage(query, bobOwners.person)).toEqual([]);
    expect(await readUsage(query, "platform")).toEqual([{ kind: "model", amount: 900_000 }]);
  });

  it("refuses an amount over the cap on new rows and stores neither", async () => {
    const query = await database();

    expect(await admitUsage(query, annOwners, "model", 1_200_000, caps)).toBeNull();
    expect(await readUsage(query, annOwners.person)).toEqual([]);
    expect(await readUsage(query, "platform")).toEqual([]);
  });

  it("counts each kind on its own row", async () => {
    const query = await database();

    await admitUsage(query, annOwners, "model", 900_000, caps);

    expect(await admitUsage(query, annOwners, "computer", 900_000, caps)).not.toBeNull();
    expect(await readUsage(query, annOwners.person)).toEqual([
      { kind: "computer", amount: 900_000 },
      { kind: "model", amount: 900_000 },
    ]);
  });
});
