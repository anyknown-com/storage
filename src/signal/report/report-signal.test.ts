import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { readRows } from "../../thread/read-rows";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, ann, bus, database, insertFire, run } from "../apply-signal/fixture";
import { columns, type StoredSignal } from "../signal";
import { markSignal } from "./mark-signal";
import { reportSignal } from "./report-signal";

const report = "00000000-0000-0000-0000-0000000000e1";

const told = { fires: 1, outcome: "told" as const, text: "307 還有 6 分鐘到站" };

const clean = { failing: null, retryAt: null };

async function stored(query: Query): Promise<StoredSignal | undefined> {
  const [signal] = await query<StoredSignal>(`select ${columns} from signal where id = $1`, [bus]);

  return signal;
}

async function running(query: Query, fires: string[]) {
  const signal = await stored(query);

  if (!signal) throw new Error("no signal");

  return markSignal(
    query,
    { personId: ann, ...signal },
    { running: { runId: run, fires, at: "2026-11-20T23:40:01.000Z" } },
  );
}

describe("reportSignal", () => {
  it("moves the watermark and clears running in one statement", async () => {
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });

    const fire = await insertFire(query, bus, "time");
    const marked = await running(query, [fire]);

    expect(marked?.running).toMatchObject({ runId: run, fires: [fire] });

    const reported = await reportSignal(
      query,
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
        query,
        { id: report, body: told },
        { personId: ann, id: bus, handledSeq: 0 },
        { handled: 2, ...clean },
      ),
    ).toEqual(reported);
  });

  it("stores neither the report nor the watermark when the row insert fails", async () => {
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });
    await insertFire(query, bus, "time");
    await running(query, []);
    await query("alter table thread add constraint no_report check (kind <> 'report')");

    await expect(
      reportSignal(
        query,
        { id: report, body: told },
        { personId: ann, id: bus, handledSeq: 0 },
        { handled: 2, ...clean },
      ),
    ).rejects.toThrow(/no_report/);
    expect(await stored(query)).toMatchObject({ handledSeq: 0, running: { runId: run } });
  });

  it("moves no watermark for the now report of a paused signal", async () => {
    const query = await database();
    const added = await applySignal(query, addBus, { id: crypto.randomUUID() });

    await insertFire(query, bus, "time");
    await applySignal(
      query,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: added?.signal.revision ?? "",
      },
      { id: crypto.randomUUID() },
    );

    const now = await insertFire(query, bus, "now");

    await running(query, [now]);

    const reported = await reportSignal(
      query,
      { id: report, runId: run, body: { ...told, fireIds: [now] } },
      { personId: ann, id: bus, handledSeq: 0 },
      { handled: 4, ...clean },
    );

    expect(reported?.signal).toMatchObject({ state: "paused", handledSeq: 0, running: null });
    expect(reported?.row.body).toMatchObject({ fireIds: [now] });
  });

  it("refuses a report on a stale watermark and sets the watch only when named", async () => {
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });

    const watch = {
      up: false,
      since: "2026-11-19T01:00:00.000Z",
      count: 1,
      lastAt: "2026-11-19T01:00:00.000Z",
      status: 503,
    };

    const changed = await reportSignal(
      query,
      { id: report, body: { ...told, fires: 0, watch: { up: false, status: 503 } } },
      { personId: ann, id: bus, handledSeq: 0 },
      { handled: null, ...clean, watch },
    );

    expect(changed?.signal).toMatchObject({ handledSeq: 0, watch });
    expect(
      await reportSignal(
        query,
        { id: crypto.randomUUID(), body: told },
        { personId: ann, id: bus, handledSeq: 5 },
        { handled: 9, ...clean },
      ),
    ).toBeNull();
    expect((await readRows(query, ann, 0)).map(({ kind }) => kind)).toEqual(["signal", "report"]);
  });
});
