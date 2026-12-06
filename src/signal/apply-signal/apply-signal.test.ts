import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { openSignal } from "../sealed";
import { columns, type SignalChange, type StoredSignal } from "../signal";
import { applySignal } from "./apply-signal";
import {
  addBus,
  addOrders,
  ann,
  bus,
  busSignal,
  database,
  hook,
  insertFire,
  insertReport,
  orders,
  run,
} from "./fixture";

const added = "00000000-0000-0000-0000-0000000000a1";
const changed = "00000000-0000-0000-0000-0000000000a2";
const resumed = "00000000-0000-0000-0000-0000000000a3";
const late = "00000000-0000-0000-0000-0000000000a4";

async function signals(store: Store): Promise<StoredSignal[]> {
  const rows = await store.query<StoredSignal>(
    `select ${columns} from signal where person_id = $1 order by id`,
    [ann],
  );

  return Promise.all(rows.map((signal) => openSignal(store, ann, signal)));
}

function hooks({ query }: Store) {
  return query<{ hash: string | null; keyId: string | null }>(
    `select hook_hash as hash, hook_key_id as "keyId" from signal where id = $1`,
    [orders],
  );
}

describe("applySignal", () => {
  it("adds the signal and its row in one statement", async () => {
    const store = await database();

    const written = await applySignal(store, addBus, { id: added, runId: run, model: "fake" });

    expect(written?.signal).toMatchObject({
      id: bus,
      kind: "time",
      state: "on",
      nextAt: new Date("2026-11-20T23:40:00Z"),
      handledSeq: 0,
      model: null,
    });
    expect(written?.row).toMatchObject({
      id: added,
      seq: 1,
      kind: "signal",
      runId: run,
      model: "fake",
      body: {
        op: "add",
        signalId: bus,
        by: "ai",
        fields: ["title", "summary", "instruction", "spec", "scope", "model"],
        after: {
          title: "上班日 7:40",
          spec: { kind: "time", cron: ["40 7 * * 1-5"] },
          scope: "none",
          model: null,
          state: "on",
        },
      },
    });
    expect(written?.late).toBeNull();
    expect(await signals(store)).toEqual([written?.signal]);
  });

  it("stores both modes, with defaults when the add leaves them out", async () => {
    const store = await database();
    const modes = { executionMode: "sub_thread", permissionMode: "ask" } as const;
    const first = await applySignal(store, addBus, { id: added });

    expect(first?.signal).toMatchObject({ executionMode: "sub_agent", permissionMode: "auto" });

    const set: SignalChange = {
      op: "set",
      personId: ann,
      by: "person",
      signalId: bus,
      revision: first?.signal.revision ?? "",
      fields: modes,
      nextAt: null,
    };

    const second = await applySignal(store, set, { id: changed });
    const addModes = { ...addBus, signal: busSignal({ id: orders, ...modes }) };
    const third = await applySignal(store, addModes, { id: resumed });

    expect(second?.signal).toMatchObject({ ...modes, title: "上班日 7:40" });
    expect(second?.row.body).toMatchObject({ fields: Object.keys(modes), after: modes });
    expect(third?.signal).toMatchObject(modes);
    expect(await signals(store)).toEqual([second?.signal, third?.signal]);
  });

  it("stores no signal when the row insert fails", async () => {
    const store = await database();

    await store.query("alter table thread add constraint no_signal check (kind <> 'signal')");

    await expect(applySignal(store, addBus, { id: added })).rejects.toThrow(/no_signal/);
    expect(await signals(store)).toEqual([]);
  });

  it("refuses a spec of another kind by the check", async () => {
    const store = await database();
    const wrong = { ...addOrders, signal: busSignal({ kind: "hook" }) };

    await expect(applySignal(store, wrong, { id: added })).rejects.toThrow(/signal_spec_of_kind/);
  });

  it("stores neither the signal nor its row for a change on a stale revision", async () => {
    const store = await database();
    const first = await applySignal(store, addBus, { id: added });

    const set: SignalChange = {
      op: "set",
      personId: ann,
      by: "person",
      signalId: bus,
      revision: first?.signal.revision ?? "",
      fields: { title: "上班日 7:30", model: { id: "claude-haiku-5-5" } },
      nextAt: new Date("2026-11-20T23:30:00Z"),
    };

    const second = await applySignal(store, set, { id: changed });

    expect(second?.signal).toMatchObject({
      title: "上班日 7:30",
      summary: "告訴你 307 的進站時間",
      model: { id: "claude-haiku-5-5" },
      nextAt: new Date("2026-11-20T23:30:00Z"),
    });
    expect(second?.signal.revision).not.toBe(first?.signal.revision);
    expect(second?.row.body).toMatchObject({ op: "set", fields: ["title", "model"] });

    const stale = { ...set, fields: { title: "上班日 7:20" } };

    expect(await applySignal(store, stale, { id: crypto.randomUUID() })).toBeNull();
    expect(await signals(store)).toEqual([second?.signal]);
    expect((await readRows(store, ann, 0)).map(({ id }) => id)).toEqual([added, changed]);
  });

  it("returns the stored pair for a known row id", async () => {
    const store = await database();
    const first = await applySignal(store, addBus, { id: added });

    expect(await applySignal(store, addOrders, { id: added })).toEqual(first);

    const pause: SignalChange = {
      op: "pause",
      personId: ann,
      by: "person",
      signalId: bus,
      revision: first?.signal.revision ?? "",
    };

    const paused = await applySignal(store, pause, { id: changed });

    expect(paused?.signal).toMatchObject({ state: "paused", nextAt: null });
    expect(await applySignal(store, pause, { id: changed })).toEqual(paused);
    expect(await signals(store)).toEqual([paused?.signal]);
    expect((await readRows(store, ann, 0)).map(({ id }) => id)).toEqual([added, changed]);
  });

  it("resumes fresh: the automatic fires below the oldest open now fire are one late report", async () => {
    const store = await database();
    const first = await applySignal(store, addBus, { id: added });

    const paused = await applySignal(
      store,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: first?.signal.revision ?? "",
      },
      { id: changed },
    );

    await insertFire(store, bus, "time");
    await insertFire(store, bus, "time");
    await insertFire(store, bus, "now");
    await insertFire(store, bus, "time");

    const resume: SignalChange = {
      op: "resume",
      personId: ann,
      by: "person",
      signalId: bus,
      revision: paused?.signal.revision ?? "",
      nextAt: new Date("2026-11-21T23:40:00Z"),
      cursor: null,
      lateId: late,
    };

    const written = await applySignal(store, resume, { id: resumed });

    expect(written?.signal).toMatchObject({ state: "on", handledSeq: 4 });
    expect(written?.row).toMatchObject({ id: resumed, seq: 7, body: { op: "resume" } });
    expect(written?.late).toMatchObject({
      id: late,
      seq: 8,
      kind: "report",
      body: { signalId: bus, title: "上班日 7:40", fires: 2, outcome: "late" },
    });
    expect(await applySignal(store, resume, { id: resumed })).toEqual(written);
  });

  it("moves the watermark past a now fire that a report already handled", async () => {
    const store = await database();
    const first = await applySignal(store, addBus, { id: added });

    const paused = await applySignal(
      store,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: first?.signal.revision ?? "",
      },
      { id: changed },
    );

    await insertFire(store, bus, "time");
    await insertReport(store, bus, [await insertFire(store, bus, "now")]);
    await insertFire(store, bus, "time");

    const written = await applySignal(
      store,
      {
        op: "resume",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: paused?.signal.revision ?? "",
        nextAt: null,
        cursor: null,
        lateId: late,
      },
      { id: resumed },
    );

    expect(written?.signal.handledSeq).toBe(6);
    expect(written?.late?.body).toMatchObject({ fires: 2, outcome: "late" });
  });

  it("resumes without a late report when no fire is left", async () => {
    const store = await database();
    const first = await applySignal(store, addBus, { id: added });

    const paused = await applySignal(
      store,
      {
        op: "pause",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: first?.signal.revision ?? "",
      },
      { id: changed },
    );

    const written = await applySignal(
      store,
      {
        op: "resume",
        personId: ann,
        by: "person",
        signalId: bus,
        revision: paused?.signal.revision ?? "",
        nextAt: null,
        cursor: null,
        lateId: late,
      },
      { id: resumed },
    );

    expect(written?.late).toBeNull();
    expect(written?.signal.handledSeq).toBe(0);
  });

  it("rotates the hook, and a delete drops the hash and handles the open fires", async () => {
    const store = await database();
    const first = await applySignal(store, addOrders, { id: added });

    const rotated = await applySignal(
      store,
      {
        op: "rotate",
        personId: ann,
        by: "person",
        signalId: orders,
        revision: first?.signal.revision ?? "",
        hook: { ...hook, hash: "b".repeat(64), keyId: "k2" },
      },
      { id: changed },
    );

    expect(await hooks(store)).toEqual([{ hash: "b".repeat(64), keyId: "k2" }]);

    await insertFire(store, orders, "hook");

    const deleted = await applySignal(
      store,
      {
        op: "delete",
        personId: ann,
        by: "person",
        signalId: orders,
        revision: rotated?.signal.revision ?? "",
      },
      { id: resumed },
    );

    expect(deleted?.signal).toMatchObject({ state: "deleted", handledSeq: 3 });
    expect(deleted?.late).toBeNull();
    expect(await hooks(store)).toEqual([{ hash: null, keyId: null }]);
  });
});
