import { describe, expect, it } from "vitest";
import { database } from "./fixture";
import { readSweepCursor } from "./read-sweep-cursor";
import { readSweepStartedAt } from "./read-sweep-started-at";
import { saveSweepCursor } from "./save-sweep-cursor";

const old = new Date("2026-01-01T00:00:00Z");

describe("saveSweepCursor", () => {
  it("keeps the start of a pass while its cursor moves", async () => {
    const query = await database();

    await saveSweepCursor(query, "scan", "ann/f1");
    await query("update sweep_state set started_at = $1", [old]);
    await saveSweepCursor(query, "scan", "ann/f2");

    expect(await readSweepCursor(query, "scan")).toBe("ann/f2");
    expect(await readSweepStartedAt(query, "scan")).toEqual(old);
  });

  it("starts the next pass when the cursor ends", async () => {
    const query = await database();

    await saveSweepCursor(query, "scan", "ann/f1");
    await query("update sweep_state set started_at = $1", [old]);
    await saveSweepCursor(query, "scan", null);

    expect(await readSweepCursor(query, "scan")).toBeNull();
    expect((await readSweepStartedAt(query, "scan"))?.getTime()).toBeGreaterThan(old.getTime());
  });
});
