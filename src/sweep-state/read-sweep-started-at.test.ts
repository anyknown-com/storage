import { describe, expect, it } from "vitest";
import { database } from "./fixture";
import { readSweepStartedAt } from "./read-sweep-started-at";
import { saveSweepCursor } from "./save-sweep-cursor";

const old = new Date("2026-01-01T00:00:00Z");

describe("readSweepStartedAt", () => {
  it("answers null for a pass that never saved and the start of one that did", async () => {
    const query = await database();

    expect(await readSweepStartedAt(query, "scan")).toBeNull();

    await saveSweepCursor(query, "scan", "ann/f1");
    await query("update sweep_state set started_at = $1", [old]);

    expect(await readSweepStartedAt(query, "scan")).toEqual(old);
    expect(await readSweepStartedAt(query, "other")).toBeNull();
  });
});
