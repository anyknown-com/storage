import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, bob, bus, database } from "../apply-signal/fixture";
import { readSignal } from "./read-signal";

describe("readSignal", () => {
  it("returns a deleted signal by id, and null once its purge is pending or for another person", async () => {
    const query = await database();
    const added = await applySignal(query, addBus, { id: crypto.randomUUID() });

    await applySignal(
      query,
      {
        op: "delete",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: added?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    expect(await readSignal(query, ann, bus)).toMatchObject({ id: bus, state: "deleted" });
    expect(await readSignal(query, bob, bus)).toBeNull();

    await query("update signal set purge_pending = true where id = $1", [bus]);

    expect(await readSignal(query, ann, bus)).toBeNull();
  });
});
