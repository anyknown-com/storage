import { describe, expect, it } from "vitest";
import { createApp } from "../../app/create-app";
import { flow, intend, newApp, run } from "../../app/fixture";
import { newFile, storeFile } from "../../file/fixture";
import { applyMemory } from "../../memory/apply-memory/apply-memory";
import { ann, bus, database, note } from "../../memory/apply-memory/fixture";
import type { Query } from "../../query";
import type { Store } from "../../store";
import { createPurgeJob } from "../job/create-purge-job";
import { empty } from "../job/fixture";
import { append, holding, removedBy } from "./fixture";
import { purgeOne } from "./purge-one";

const orders = "00000000-0000-0000-0000-0000000000e2";
const shot = "00000000-0000-0000-0000-0000000000f4";

async function addSignal(query: Query) {
  await query(
    `insert into signal (person_id, id, kind, title, summary, instruction, spec, scope, state,
       revision)
     values ($1, $2, 'hook', '新訂單', '整理成一句話', '有人呼叫就整理成一句話', '{"kind":"hook"}',
       'none', 'on', gen_random_uuid())`,
    [ann, orders],
  );
}

const reminder = (question: string, title: string) => ({
  of: "question",
  itemId: null,
  question,
  title,
  until: "2026-11-20T08:00:00Z",
  waiting: null,
  ifNoAnswer: null,
});

const proposal = (op: string, memoryId: string | null, title = "只看 307") => ({
  memory: { op, memoryId, rev: null, content: { title }, source: "ai" },
});

const delivery = (seqs: number[]) => ({
  subscriptionId: "main",
  deliveryId: crypto.randomUUID(),
  seqs,
  more: false,
});

async function ask(store: Store, title: string, body: object, id = crypto.randomUUID()) {
  await append(store, ann, "question", { kind: "agree", title, ...body }, id);
  await append(store, ann, "remind", reminder(id, title));

  return id;
}

describe("purgeOne leaves no row that names the thing", () => {
  it("removes a signal's signal rows, the questions it asked, its notices and reminders", async () => {
    const store = await database();
    const { query } = store;

    const after = {
      title: "新訂單",
      summary: "整理成一句話",
      instruction: "有人呼叫就整理成一句話",
    };

    await addSignal(query);
    await query(
      `insert into signal_runs (person_id, id, signal_id, execution_mode, status, trigger_cause)
       values ($1, gen_random_uuid(), $2, 'sub_agent', 'ok', 'hook')`,
      [ann, orders],
    );
    await append(store, ann, "signal", { op: "add", signalId: orders, after });
    await ask(store, "新訂單要寄給誰？", { signal: orders, origin: { signal: orders } });
    await append(store, ann, "notice", { of: "connection", provider: "google", signals: [orders] });
    await ask(store, "明天幾點出門？", {});

    expect(await removedBy(query, () => purgeOne(query, ann, "signal", orders))).toEqual([
      "signal",
      "signal_runs",
      ...Array(4).fill("thread"),
    ]);
    expect(await holding(store, "新訂單")).toEqual([]);
  });

  it("trims a signal's seqs out of deliveries and deletes a delivery left with none", async () => {
    const store = await database();
    const { query } = store;
    const other = crypto.randomUUID();

    await addSignal(query);

    const fired = await append(store, ann, "fire", { signalId: orders, cause: "hook" });
    const kept = await append(store, ann, "fire", { signalId: other, cause: "hook" });

    await append(store, ann, "delivery", delivery([fired]));
    await append(store, ann, "delivery", delivery([fired, kept]));
    await append(store, ann, "delivery", delivery([kept]));
    await purgeOne(query, ann, "signal", orders);

    const left = await query<{ seqs: number[] }>(
      `select body->'seqs' as seqs from thread where person_id = $1 and kind = 'delivery'
       order by seq`,
      [ann],
    );

    expect(left).toEqual([{ seqs: [kept] }, { seqs: [kept] }]);
  });

  it("removes the questions that proposed a memory, their re-asks and reminders", async () => {
    const store = await database();
    const { query } = store;
    const first = await ask(store, "記下來：只看 307", { proposal: proposal("add", null) });

    const asked = await ask(store, "記下來：只看 307", {
      proposal: proposal("add", null),
      reAsks: first,
    });

    const answer = await append(store, ann, "input", {
      text: "對",
      question: asked,
      choice: "yes",
    });

    await applyMemory(
      store,
      { action: "add", personId: ann, by: "ai", memory: note(bus, { fromSeq: answer }), files: [] },
      { id: crypto.randomUUID() },
    );
    await ask(store, "改掉只看 307", { proposal: proposal("replace", bus) });
    await ask(store, "記下來：每天喝水", { proposal: proposal("add", null, "每天喝水") });

    await createPurgeJob(query, {
      personId: ann,
      id: crypto.randomUUID(),
      what: "memory",
      target: bus,
      inventory: empty,
    });
    await purgeOne(query, ann, "memory", bus);

    expect(await holding(store, "只看 307")).toEqual([]);
    expect(await holding(store, "每天喝水")).toHaveLength(2);
    expect(await holding(store, "對")).toHaveLength(1);
  });

  it("removes an app's comment, takedown and feedback rows with their files, not its app rows", async () => {
    const store = await database();
    const { query } = store;

    await intend(query, "a");
    await createApp(store, newApp(), { id: crypto.randomUUID(), runId: run, model: "fake" });
    await append(store, ann, "comment", { appId: flow, title: "loop 流程圖", number: 1 });
    await append(store, ann, "takedown", { appId: flow, title: "loop 流程圖" });

    const part = { selector: "#go", label: "出發", tag: "button", text: "出發吧" };
    const target = { kind: "part", part };

    const fed = await append(store, ann, "input", {
      text: "按鈕改藍色",
      app: { appId: flow, version: 1, target },
    });

    await storeFile(store, { ...newFile(shot), name: "畫面.png" });
    await query("update file set input_seq = $2 where id = $1", [shot, fed]);
    await createPurgeJob(query, {
      personId: ann,
      id: crypto.randomUUID(),
      what: "app",
      target: flow,
      inventory: empty,
    });

    expect(await removedBy(query, () => purgeOne(query, ann, "app", flow))).toEqual([
      "app",
      "app_version",
      "file",
      ...Array(3).fill("thread"),
    ]);
    expect(await holding(store, "出發吧")).toEqual([]);
    expect(await holding(store, "畫面.png")).toEqual([]);
  });
});
