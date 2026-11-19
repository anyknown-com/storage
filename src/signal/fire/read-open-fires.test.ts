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
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });

    const fire = await insertFire(query, bus, "time");

    await insertInputs(query, 300);

    expect((await readOpenFires(query, ann)).map(({ id }) => id)).toEqual([fire]);
  });

  it("gives a paused signal only its now fires that no report names", async () => {
    const query = await database();
    const added = await applySignal(query, addBus, { id: crypto.randomUUID() });

    await applySignal(query, addOrders, { id: crypto.randomUUID() });

    const queued = await insertFire(query, bus, "time");
    const handled = await insertFire(query, bus, "now");
    const now = await insertFire(query, bus, "now");
    const hook = await insertFire(query, orders, "hook");

    await insertReport(query, bus, [handled]);
    await applySignal(
      query,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: added?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    const open = await readOpenFires(query, ann);

    expect(open.map(({ id }) => id)).toEqual([now, hook]);
    expect(open.map(({ id }) => id)).not.toContain(queued);
  });
});
