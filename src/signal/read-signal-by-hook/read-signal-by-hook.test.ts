import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addOrders, ann, database, hook, orders } from "../apply-signal/fixture";
import { readSignalByHook } from "./read-signal-by-hook";

describe("readSignalByHook", () => {
  it("finds the person, id and state by the hash, and nothing for an unknown hash", async () => {
    const store = await database();

    await applySignal(store, addOrders, { id: crypto.randomUUID() });

    expect(await readSignalByHook(store, hook.hash)).toEqual({
      personId: ann,
      id: orders,
      state: "on",
    });
    expect(await readSignalByHook(store, "c".repeat(64))).toBeNull();
  });
});
