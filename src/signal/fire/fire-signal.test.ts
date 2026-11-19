import { describe, expect, it } from "vitest";
import { readRows } from "../../thread/read-rows";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, bus, database, run } from "../apply-signal/fixture";
import { reportSignal } from "../report/report-signal";
import { fireSignal } from "./fire-signal";

const fire = "00000000-0000-0000-0000-0000000000f1";

const at = "2026-11-20T23:40:00.000Z";

describe("fireSignal", () => {
  it("stores one row for the same fire id twice and moves next_at once", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });
    const signal = { personId: ann, id: bus, nextAt: added?.signal.nextAt ?? null };
    const nextAt = new Date("2026-11-23T23:40:00Z");
    const row = { id: fire, body: { cause: "time" as const, at } };

    const first = await fireSignal(store, row, signal, nextAt);

    expect(first?.fire).toMatchObject({
      id: fire,
      kind: "fire",
      body: { signalId: bus, cause: "time", at },
    });
    expect(first?.signal.nextAt).toEqual(nextAt);

    const again = await fireSignal(store, row, { ...signal, nextAt }, nextAt);

    expect(again).toEqual({ fire: null, signal: first?.signal });
    expect((await readRows(store, ann, 0)).filter(({ kind }) => kind === "fire")).toHaveLength(1);
  });

  it("stores no fire and keeps next_at when next_at moved since it was read", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });

    const stale = { personId: ann, id: bus, nextAt: new Date("2026-11-19T23:40:00Z") };
    const row = { id: fire, body: { cause: "time" as const, at } };

    expect(await fireSignal(store, row, stale, new Date("2026-11-23T23:40:00Z"))).toBeNull();
    expect((await readRows(store, ann, 0)).map(({ kind }) => kind)).toEqual(["signal"]);
  });

  it("stores no fire, report or change for a signal that waits to be purged", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });
    const signal = added?.signal;

    if (!signal) throw new Error("no signal");

    await store.query("update signal set purge_pending = true where id = $1", [bus]);

    const key = { personId: ann, id: bus, nextAt: signal.nextAt, handledSeq: signal.handledSeq };
    const row = { id: fire, body: { cause: "hook" as const, at } };
    const told = { fires: 1, outcome: "told" as const, text: "307 還有 6 分鐘到站" };
    const report = { id: crypto.randomUUID(), runId: run, body: told };
    const pause = { op: "pause" as const, personId: ann, by: "ai" as const, signalId: bus };

    expect(await fireSignal(store, row, key, null)).toBeNull();
    expect(
      await reportSignal(store, report, key, { handled: 1, failing: null, retryAt: null }),
    ).toBeNull();
    expect(
      await applySignal(
        store,
        { ...pause, revision: signal.revision },
        { id: crypto.randomUUID() },
      ),
    ).toBeNull();
    expect((await readRows(store, ann, 0)).map(({ kind }) => kind)).toEqual(["signal"]);
  });
});
