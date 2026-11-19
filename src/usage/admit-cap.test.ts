import { describe, expect, it } from "vitest";
import { admitCap } from "./admit-cap";
import { database } from "./fixture";
import { readUsage } from "./read-usage";

const cap = { owner: "report:hash-a", kind: "report", limit: 3 };

describe("admitCap", () => {
  it("admits up to the limit at once and refuses the rest without passing it", async () => {
    const store = await database();

    const admitted = await Promise.all(Array.from({ length: 5 }, () => admitCap(store, cap)));

    expect(admitted.filter((result) => result === "ok")).toHaveLength(3);
    expect(await admitCap(store, cap)).toBe("refused");
    expect(await readUsage(store, cap.owner)).toEqual([{ kind: "report", amount: 3 }]);
  });

  it("counts each owner on its own row and refuses a limit of 0", async () => {
    const store = await database();

    await Promise.all([admitCap(store, cap), admitCap(store, cap), admitCap(store, cap)]);

    expect(await admitCap(store, { ...cap, owner: "report:hash-b" })).toBe("ok");
    expect(await admitCap(store, { ...cap, owner: "report:hash-c", limit: 0 })).toBe("refused");
    expect(await readUsage(store, "report:hash-b")).toEqual([{ kind: "report", amount: 1 }]);
    expect(await readUsage(store, "report:hash-c")).toEqual([]);
  });
});
