import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import {
  addBus,
  addOrders,
  ann,
  bus,
  database,
  insertFire,
  insertReport,
  orders,
} from "../apply-signal/fixture";
import { insertInputs } from "./fixture";
import { readOpenFires } from "./read-open-fires";

describe("readOpenFires", () => {
  it("returns a fire under 300 newer rows", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });

    const fire = await insertFire(store, bus, "time");

    await insertInputs(store, 300);

    expect((await readOpenFires(store, ann)).map(({ id }) => id)).toEqual([fire]);
  });

  it("gives a paused signal only its now fires that no report names", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });

    await applySignal(store, addOrders, { id: crypto.randomUUID() });

    const queued = await insertFire(store, bus, "time");
    const handled = await insertFire(store, bus, "now");
    const now = await insertFire(store, bus, "now");
    const hook = await insertFire(store, orders, "hook");

    await insertReport(store, bus, [handled]);
    await applySignal(
      store,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: added?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    const open = await readOpenFires(store, ann);

    expect(open.map(({ id }) => id)).toEqual([now, hook]);
    expect(open.map(({ id }) => id)).not.toContain(queued);
  });
});
