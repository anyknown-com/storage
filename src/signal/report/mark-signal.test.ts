import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, database } from "../apply-signal/fixture";
import { markSignal } from "./mark-signal";

describe("markSignal", () => {
  it("sets the named fields without a new revision, and refuses a value read before a change", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });

    if (!added) throw new Error("no signal");

    const read = { personId: ann, ...added.signal };
    const retryAt = new Date("2026-11-20T23:42:00Z");

    const marked = await markSignal(store, read, { retryAt, nextAt: null });

    expect(marked).toMatchObject({ retryAt, nextAt: null, revision: added.signal.revision });
    expect(await markSignal(store, read, { retryAt: null })).toBeNull();
  });

  it("sets a sealed field only while its opened value is the one read", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });

    if (!added) throw new Error("no signal");

    const read = { personId: ann, ...added.signal };
    const watch = { up: true, since: "2026-11-20T23:40:00Z", count: 1, lastAt: "", status: 200 };
    const marked = await markSignal(store, read, { watch });
    const reordered = { status: 200, count: 1, lastAt: "", since: watch.since, up: true };

    expect(marked?.watch).toEqual(watch);
    expect(await markSignal(store, read, { watch: null })).toBeNull();
    expect(await markSignal(store, { ...read, watch: reordered }, { watch: null })).toMatchObject({
      watch: null,
    });
  });
});
