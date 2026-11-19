import { describe, expect, it } from "vitest";
import { database } from "./fixture";
import { readSweepCursor } from "./read-sweep-cursor";
import { saveSweepCursor } from "./save-sweep-cursor";

describe("readSweepCursor", () => {
  it("answers null for a pass that never saved and the last cursor of one that did", async () => {
    const query = await database();

    expect(await readSweepCursor(query, "scan")).toBeNull();

    await saveSweepCursor(query, "scan", "ann/f1");

    expect(await readSweepCursor(query, "scan")).toBe("ann/f1");
    expect(await readSweepCursor(query, "other")).toBeNull();
  });
});
