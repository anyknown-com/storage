import { describe, expect, it } from "vitest";
import { admitCap } from "./admit-cap";
import { database } from "./fixture";
import { readUsage } from "./read-usage";

const cap = { owner: "report:hash-a", kind: "report", limit: 3 };

describe("admitCap", () => {
  it("admits up to the limit at once and refuses the rest without passing it", async () => {
    const query = await database();

    const admitted = await Promise.all(Array.from({ length: 5 }, () => admitCap(query, cap)));

    expect(admitted.filter((result) => result === "ok")).toHaveLength(3);
    expect(await admitCap(query, cap)).toBe("refused");
    expect(await readUsage(query, cap.owner)).toEqual([{ kind: "report", amount: 3 }]);
  });

  it("counts each owner on its own row and refuses a limit of 0", async () => {
    const query = await database();

    await Promise.all([admitCap(query, cap), admitCap(query, cap), admitCap(query, cap)]);

    expect(await admitCap(query, { ...cap, owner: "report:hash-b" })).toBe("ok");
    expect(await admitCap(query, { ...cap, owner: "report:hash-c", limit: 0 })).toBe("refused");
    expect(await readUsage(query, "report:hash-b")).toEqual([{ kind: "report", amount: 1 }]);
    expect(await readUsage(query, "report:hash-c")).toEqual([]);
  });
});
