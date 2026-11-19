import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bus, database, insertFire, orders } from "../apply-signal/fixture";
import { countHookFires } from "./count-hook-fires";

describe("countHookFires", () => {
  it("counts only the signal's hook fires after since", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });
    await applySignal(store, addOrders, { id: crypto.randomUUID() });

    const old = await insertFire(store, bus, "hook");

    await insertFire(store, bus, "hook");
    await insertFire(store, bus, "now");
    await insertFire(store, orders, "hook");
    await store.query(`update thread set created_at = now() - interval '2 minutes' where id = $1`, [
      old,
    ]);

    const minuteAgo = new Date(Date.now() - 60_000);

    expect(await countHookFires(store, ann, bus, minuteAgo)).toBe(1);
    expect(await countHookFires(store, ann, bus, new Date(Date.now() - 3_600_000))).toBe(2);
  });
});
