import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bus, database, insertFire, orders } from "../apply-signal/fixture";
import { countHookFires } from "./count-hook-fires";

describe("countHookFires", () => {
  it("counts only the signal's hook fires after since", async () => {
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });
    await applySignal(query, addOrders, { id: crypto.randomUUID() });

    const old = await insertFire(query, bus, "hook");

    await insertFire(query, bus, "hook");
    await insertFire(query, bus, "now");
    await insertFire(query, orders, "hook");
    await query(`update thread set created_at = now() - interval '2 minutes' where id = $1`, [old]);

    const minuteAgo = new Date(Date.now() - 60_000);

    expect(await countHookFires(query, ann, bus, minuteAgo)).toBe(1);
    expect(await countHookFires(query, ann, bus, new Date(Date.now() - 3_600_000))).toBe(2);
  });
});
