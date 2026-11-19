import { describe, expect, it } from "vitest";
import { readRows } from "../../thread/read-rows";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, bus, database } from "../apply-signal/fixture";
import { fireSignal } from "./fire-signal";

const fire = "00000000-0000-0000-0000-0000000000f1";

const at = "2026-11-20T23:40:00.000Z";

describe("fireSignal", () => {
  it("stores one row for the same fire id twice and moves next_at once", async () => {
    const query = await database();
    const added = await applySignal(query, addBus, { id: crypto.randomUUID() });
    const signal = { personId: ann, id: bus, nextAt: added?.signal.nextAt ?? null };
    const nextAt = new Date("2026-11-23T23:40:00Z");
    const row = { id: fire, body: { cause: "time" as const, at } };

    const first = await fireSignal(query, row, signal, nextAt);

    expect(first?.fire).toMatchObject({
      id: fire,
      kind: "fire",
      body: { signalId: bus, cause: "time", at },
    });
    expect(first?.signal.nextAt).toEqual(nextAt);

    const again = await fireSignal(query, row, { ...signal, nextAt }, nextAt);

    expect(again).toEqual({ fire: null, signal: first?.signal });
    expect((await readRows(query, ann, 0)).filter(({ kind }) => kind === "fire")).toHaveLength(1);
  });

  it("stores no fire and keeps next_at when next_at moved since it was read", async () => {
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });

    const stale = { personId: ann, id: bus, nextAt: new Date("2026-11-19T23:40:00Z") };
    const row = { id: fire, body: { cause: "time" as const, at } };

    expect(await fireSignal(query, row, stale, new Date("2026-11-23T23:40:00Z"))).toBeNull();
    expect((await readRows(query, ann, 0)).map(({ kind }) => kind)).toEqual(["signal"]);
  });
});
