import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bob, bus, database, hook, orders } from "../apply-signal/fixture";
import { readHookSecret } from "./read-hook-secret";

describe("readHookSecret", () => {
  it("returns the sealed token with its revision, and null without one", async () => {
    const query = await database();
    const written = await applySignal(query, addOrders, { id: crypto.randomUUID() });

    await applySignal(query, addBus, { id: crypto.randomUUID() });

    expect(await readHookSecret(query, ann, orders)).toEqual({
      secret: hook.secret,
      iv: hook.iv,
      keyId: "k1",
      revision: written?.signal.revision,
    });
    expect(await readHookSecret(query, ann, bus)).toBeNull();
    expect(await readHookSecret(query, bob, orders)).toBeNull();
  });
});
