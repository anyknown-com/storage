import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, bus, database, insertFire, run } from "../apply-signal/fixture";
import { columns, type StoredSignal } from "../signal";
import { markSignal } from "./mark-signal";
import { reportSignal } from "./report-signal";

const report = "00000000-0000-0000-0000-0000000000e1";

const told = { fires: 1, outcome: "told" as const, text: "307 還有 6 分鐘到站" };

const clean = { failing: null, retryAt: null };

async function stored(store: Store): Promise<StoredSignal | undefined> {
  const [signal] = await store.query<StoredSignal>(`select ${columns} from signal where id = $1`, [
    bus,
  ]);

  return signal;
}

async function running(store: Store, fires: string[]) {
  const signal = await stored(store);

  if (!signal) throw new Error("no signal");

  return markSignal(
    store,
    { personId: ann, ...signal },
    { running: { runId: run, fires, at: "2026-11-20T23:40:01.000Z" } },
  );
}

describe("reportSignal", () => {
  it("moves the watermark and clears running in one statement", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });

    const fire = await insertFire(store, bus, "time");
    const marked = await running(store, [fire]);

    expect(marked?.running).toMatchObject({ runId: run, fires: [fire] });

    const reported = await reportSignal(
      store,
      { id: report, runId: run, model: "fake", body: told },
      { personId: ann, id: bus, handledSeq: 0 },
      { handled: 2, ...clean },
    );

    expect(reported?.signal).toMatchObject({ handledSeq: 2, running: null, failing: null });
    expect(reported?.row).toMatchObject({
      id: report,
      seq: 3,
      kind: "report",
      runId: run,
      model: "fake",
      body: { signalId: bus, title: "上班日 7:40", outcome: "told", fires: 1 },
    });
    expect(
      await reportSignal(
        store,
        { id: report, body: told },
        { personId: ann, id: bus, handledSeq: 0 },
        { handled: 2, ...clean },
      ),
    ).toEqual(reported);
  });

  it("stores neither the report nor the watermark when the row insert fails", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });
    await insertFire(store, bus, "time");
    await running(store, []);
    await store.query("alter table thread add constraint no_report check (kind <> 'report')");

    await expect(
      reportSignal(
        store,
        { id: report, body: told },
        { personId: ann, id: bus, handledSeq: 0 },
        { handled: 2, ...clean },
      ),
    ).rejects.toThrow(/no_report/);
    expect(await stored(store)).toMatchObject({ handledSeq: 0, running: { runId: run } });
  });

  it("moves no watermark for the now report of a paused signal", async () => {
    const store = await database();
    const added = await applySignal(store, addBus, { id: crypto.randomUUID() });

    await insertFire(store, bus, "time");
    await applySignal(
      store,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: added?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    const now = await insertFire(store, bus, "now");

    await running(store, [now]);

    const reported = await reportSignal(
      store,
      { id: report, runId: run, body: { ...told, fireIds: [now] } },
      { personId: ann, id: bus, handledSeq: 0 },
      { handled: 4, ...clean },
    );

    expect(reported?.signal).toMatchObject({ state: "paused", handledSeq: 0, running: null });
    expect(reported?.row.body).toMatchObject({ fireIds: [now] });
  });

  it("refuses a report on a stale watermark and sets the watch only when named", async () => {
    const store = await database();

    await applySignal(store, addBus, { id: crypto.randomUUID() });

    const watch = {
      up: false,
      since: "2026-11-19T01:00:00.000Z",
      count: 1,
      lastAt: "2026-11-19T01:00:00.000Z",
      status: 503,
    };

    const changed = await reportSignal(
      store,
      { id: report, body: { ...told, fires: 0, watch: { up: false, status: 503 } } },
      { personId: ann, id: bus, handledSeq: 0 },
      { handled: null, ...clean, watch },
    );

    expect(changed?.signal).toMatchObject({ handledSeq: 0, watch });
    expect(
      await reportSignal(
        store,
        { id: crypto.randomUUID(), body: told },
        { personId: ann, id: bus, handledSeq: 5 },
        { handled: 9, ...clean },
      ),
    ).toBeNull();
    expect((await readRows(store, ann, 0)).map(({ kind }) => kind)).toEqual(["signal", "report"]);
  });
});
