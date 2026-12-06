import { describe, expect, it } from "vitest";
import { expectSealed } from "../../seal/expect-sealed";
import type { Store } from "../../store";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bob, bus, database, orders } from "../apply-signal/fixture";
import { countSignalRuns } from "./count-signal-runs";
import { finishSignalRun } from "./finish-signal-run";
import { insertSignalRun } from "./insert-signal-run";
import { readSignalRun } from "./read-signal-run";
import { readSignalRuns } from "./read-signal-runs";
import { reconcileSignalRuns } from "./reconcile-signal-runs";

const first = "00000000-0000-0000-0000-0000000000e1";
const second = "00000000-0000-0000-0000-0000000000e2";
const third = "00000000-0000-0000-0000-0000000000e3";
const subThread = "00000000-0000-0000-0000-0000000000f1";

const run = (id: string, signalId = bus) =>
  ({
    personId: ann,
    id,
    signalId,
    executionMode: "sub_agent",
    triggerCause: "time",
    model: "claude",
  }) as const;

async function signalStore(): Promise<Store> {
  const store = await database();

  await applySignal(store, addBus, { id: crypto.randomUUID() });
  await applySignal(store, addOrders, { id: crypto.randomUUID() });

  return store;
}

describe("signal runs", () => {
  it("inserts a running run and finishes it once", async () => {
    const store = await signalStore();
    const inserted = await insertSignalRun(store, run(first));

    expect(inserted).toEqual({
      id: first,
      signalId: bus,
      executionMode: "sub_agent",
      status: "running",
      triggerCause: "time",
      fireCount: 1,
      subThreadId: null,
      subAgentRunId: null,
      reportSeq: null,
      model: "claude",
      summary: null,
      error: null,
      actions: 0,
      durationMs: null,
      inputTokens: null,
      outputTokens: null,
      startedAt: expect.any(Date),
      endedAt: null,
    });
    expect(await readSignalRun(store, ann, first)).toEqual(inserted);
    expect(await readSignalRun(store, bob, first)).toBeNull();

    const end = {
      status: "ok",
      actions: 2,
      inputTokens: 120,
      outputTokens: 40,
      subThreadId: subThread,
      reportSeq: 5,
    } as const;

    const finished = await finishSignalRun(store, ann, first, end);

    expect(finished).toMatchObject({ ...end, durationMs: expect.any(Number) });
    expect(finished?.endedAt).toBeInstanceOf(Date);
    expect(await finishSignalRun(store, ann, first, { status: "stopped" })).toBeNull();
    expect(await readSignalRun(store, ann, first)).toEqual(finished);
  });

  it("seals the summary and error and opens them on read", async () => {
    const store = await signalStore();
    const error = { kind: "provider", message: "Gmail refused", retryable: false } as const;

    await insertSignalRun(store, run(first));
    await finishSignalRun(store, ann, first, { status: "error", summary: "No mail read.", error });

    await expectSealed(store.query, "signal_runs");
    expect(await readSignalRun(store, ann, first)).toMatchObject({
      status: "error",
      summary: "No mail read.",
      error,
    });
  });

  it("lists the runs of one signal newest first, after a cursor", async () => {
    const store = await signalStore();

    await insertSignalRun(store, run(first));
    await insertSignalRun(store, run(second));
    await store.query("update signal_runs set started_at = now() - interval '1 minute'");
    await insertSignalRun(store, run(third));
    await insertSignalRun(store, run(crypto.randomUUID(), orders));

    const runs = await readSignalRuns(store, ann, bus, 10);

    expect(runs.map(({ id }) => id)).toEqual([third, second, first]);
    expect((await readSignalRuns(store, ann, bus, 1)).map(({ id }) => id)).toEqual([third]);
    expect((await readSignalRuns(store, ann, bus, 10, runs[1]?.id)).map(({ id }) => id)).toEqual([
      first,
    ]);
    expect(await readSignalRuns(store, bob, bus, 10)).toEqual([]);
  });

  it("counts the runs of one signal by status inside the window", async () => {
    const store = await signalStore();
    const ended = ["ok", "quiet", "error", "timeout", "interrupted", "stopped"] as const;

    await insertSignalRun(store, run(first));
    await finishSignalRun(store, ann, first, { status: "ok" });
    await store.query("update signal_runs set started_at = now() - interval '2 days'");

    const since = new Date(Date.now() - 86_400_000);

    for (const status of ended) {
      const id = crypto.randomUUID();

      await insertSignalRun(store, run(id));
      await finishSignalRun(store, ann, id, { status });
    }

    await insertSignalRun(store, run(second));
    await insertSignalRun(store, run(third, orders));

    expect(await countSignalRuns(store, ann, bus, since)).toEqual({ total: 7, ok: 2, failed: 3 });
    expect(await countSignalRuns(store, bob, bus, since)).toEqual({ total: 0, ok: 0, failed: 0 });
  });

  it("ends running runs that are not live as interrupted", async () => {
    const store = await signalStore();

    await insertSignalRun(store, run(first));
    await insertSignalRun(store, run(second));

    expect(await reconcileSignalRuns(store, ann, [second])).toEqual([
      expect.objectContaining({ id: first, status: "interrupted", endedAt: expect.any(Date) }),
    ]);
    expect(await readSignalRun(store, ann, second)).toMatchObject({ status: "running" });
    expect(await reconcileSignalRuns(store, ann, [second])).toEqual([]);
  });
});
