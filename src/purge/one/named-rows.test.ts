import { describe, expect, it } from "vitest";
import { createApp } from "../../app/create-app";
import { flow, newApp, run } from "../../app/fixture";
import { newFile } from "../../file/fixture";
import { insertFile } from "../../file/insert-file";
import { applyMemory } from "../../memory/apply-memory/apply-memory";
import { ann, bus, database, note } from "../../memory/apply-memory/fixture";
import type { Query } from "../../query";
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

async function ask(query: Query, title: string, body: object, id = crypto.randomUUID()) {
  await append(query, ann, "question", { kind: "agree", title, ...body }, id);
  await append(query, ann, "remind", reminder(id, title));

  return id;
}

describe("purgeOne leaves no row that names the thing", () => {
  it("removes a signal's signal rows, the questions it asked, its notices and reminders", async () => {
    const query = await database();

    const after = {
      title: "新訂單",
      summary: "整理成一句話",
      instruction: "有人呼叫就整理成一句話",
    };

    await addSignal(query);
    await append(query, ann, "signal", { op: "add", signalId: orders, after });
    await ask(query, "新訂單要寄給誰？", { signal: orders, origin: { signal: orders } });
    await append(query, ann, "notice", { of: "connection", provider: "google", signals: [orders] });
    await ask(query, "明天幾點出門？", {});

    expect(await removedBy(query, () => purgeOne(query, ann, "signal", orders))).toEqual([
      "signal",
      ...Array(4).fill("thread"),
    ]);
    expect(await holding(query, "新訂單")).toEqual([]);
  });

  it("removes the questions that proposed a memory, their re-asks and reminders", async () => {
    const query = await database();
    const first = await ask(query, "記下來：只看 307", { proposal: proposal("add", null) });

    const asked = await ask(query, "記下來：只看 307", {
      proposal: proposal("add", null),
      reAsks: first,
    });

    const answer = await append(query, ann, "input", {
      text: "對",
      question: asked,
      choice: "yes",
    });

    await applyMemory(
      query,
      { action: "add", personId: ann, by: "ai", memory: note(bus, { fromSeq: answer }), files: [] },
      { id: crypto.randomUUID() },
    );
    await ask(query, "改掉只看 307", { proposal: proposal("replace", bus) });
    await ask(query, "記下來：每天喝水", { proposal: proposal("add", null, "每天喝水") });

    await purgeOne(query, ann, "memory", bus);

    expect(await holding(query, "只看 307")).toEqual([]);
    expect(await holding(query, "每天喝水")).toHaveLength(2);
    expect(await holding(query, "對")).toHaveLength(1);
  });

  it("removes an app's comment, takedown and feedback rows with their files, not its app rows", async () => {
    const query = await database();

    await createApp(query, newApp(), { id: crypto.randomUUID(), runId: run, model: "fake" });
    await append(query, ann, "comment", { appId: flow, title: "loop 流程圖", number: 1 });
    await append(query, ann, "takedown", { appId: flow, title: "loop 流程圖" });

    const part = { selector: "#go", label: "出發", tag: "button", text: "出發吧" };
    const target = { kind: "part", part };

    const fed = await append(query, ann, "input", {
      text: "按鈕改藍色",
      app: { appId: flow, version: 1, target },
    });

    await insertFile(query, { ...newFile(shot), name: "畫面.png" });
    await query("update file set input_seq = $2 where id = $1", [shot, fed]);

    expect(await removedBy(query, () => purgeOne(query, ann, "app", flow))).toEqual([
      "app",
      "app_version",
      "file",
      ...Array(3).fill("thread"),
    ]);
    expect(await holding(query, "出發吧")).toEqual([]);
    expect(await holding(query, "畫面.png")).toEqual([]);
  });
});
