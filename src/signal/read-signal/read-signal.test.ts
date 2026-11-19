import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, bob, bus, database } from "../apply-signal/fixture";
import { readSignal } from "./read-signal";

describe("readSignal", () => {
  it("returns a deleted signal by id, and null once its purge is pending or for another person", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });

    await applySignal(
      store,
      {
        op: "delete",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: added?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    expect(await readSignal(store, ann, bus)).toMatchObject({ id: bus, state: "deleted" });
    expect(await readSignal(store, bob, bus)).toBeNull();

    await store.query("update signal set purge_pending = true where id = $1", [bus]);

    expect(await readSignal(store, ann, bus)).toBeNull();
  });
});
