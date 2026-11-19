import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bob, bus, database, hook, orders } from "../apply-signal/fixture";
import { readHookSecret } from "./read-hook-secret";

describe("readHookSecret", () => {
  it("returns the sealed token with its revision, and null without one", async () => {
    const store = await database();
    const written = await applySignal(store, addOrders, { id: crypto.randomUUID() });

    await applySignal(store, addBus, { id: crypto.randomUUID() });

    expect(await readHookSecret(store, ann, orders)).toEqual({
      secret: hook.secret,
      iv: hook.iv,
      keyId: "k1",
      revision: written?.signal.revision,
    });
    expect(await readHookSecret(store, ann, bus)).toBeNull();
    expect(await readHookSecret(store, bob, orders)).toBeNull();
  });
});
