import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, database } from "../apply-signal/fixture";
import { markSignal } from "./mark-signal";

describe("markSignal", () => {
  it("sets the named fields without a new revision, and refuses a value read before a change", async () => {
    const query = await database();
    const added = await applySignal(query, addBus, { id: crypto.randomUUID() });

    if (!added) throw new Error("no signal");

    const read = { personId: ann, ...added.signal };
    const retryAt = new Date("2026-11-20T23:42:00Z");

    const marked = await markSignal(query, read, { retryAt, nextAt: null });

    expect(marked).toMatchObject({ retryAt, nextAt: null, revision: added.signal.revision });
    expect(await markSignal(query, read, { retryAt: null })).toBeNull();
  });
});
