import { describe, expect, it } from "vitest";
import { createApp } from "../../app/create-app";
import { flow, intend, newApp, run } from "../../app/fixture";
import { applyMemory } from "../../memory/apply-memory/apply-memory";
import {
  ann,
  bob,
  bus,
  busBoth,
  database,
  foreign,
  note,
  prompt,
  script,
} from "../../memory/apply-memory/fixture";
import type { MemoryChange } from "../../memory/memory";
import type { Query } from "../../query";
import { createPurgeJob } from "../job/create-purge-job";
import { append, holding, removedBy } from "./fixture";
import { purgeOne } from "./purge-one";

const orders = "00000000-0000-0000-0000-0000000000e2";
const bobApp = "00000000-0000-0000-0000-0000000000e3";
const fireText = "王小明訂了三箱蘋果，電話 0912-345-678";

const add: MemoryChange = {
  action: "add",
  personId: ann,
  by: "ai",
  memory: note(bus),
  files: [
    { fileId: prompt, kind: "reference" },
    { fileId: script, kind: "program" },
  ],
};

async function addSignal(query: Query, personId: string) {
  await query(
    `insert into signal (person_id, id, kind, title, summary, instruction, spec, scope, state,
       revision)
     values ($1, $2, 'hook', '新訂單', '整理成一句話', '有人呼叫就整理成一句話', '{"kind":"hook"}',
       'none', 'on', gen_random_uuid())`,
    [personId, orders],
  );
}

const empty = { keys: [], prefixes: [], appIds: [], workspaceScopes: [], authUserIds: [] };

function fenced(query: Query, target: string) {
  return createPurgeJob(query, {
    personId: ann,
    id: crypto.randomUUID(),
    what: "memory",
    target,
    inventory: empty,
  });
}

function appRow() {
  return { id: crypto.randomUUID(), runId: run, model: "fake" };
}

function fire(text: string) {
  return {
    signalId: orders,
    cause: "hook",
    at: "2026-11-19T08:00:00Z",
    hook: { contentType: "text/plain", event: null, agent: null, body: text },
  };
}

describe("purgeOne", () => {
  it("removes a signal with its fire and report rows, and no row holds the fire text", async () => {
    const store = await database();
    const { query } = store;

    await addSignal(query, ann);
    await addSignal(query, bob);
    await append(store, ann, "fire", fire(fireText));
    await append(store, ann, "report", { signalId: orders, outcome: "told", text: fireText });
    await append(store, ann, "response", { text: "好，有新訂單我會告訴你。" });
    await append(store, bob, "fire", fire("陳大文訂了一箱梨"));
    await append(store, bob, "report", { signalId: orders, outcome: "told", text: "一箱梨" });

    expect(await removedBy(query, () => purgeOne(query, ann, "signal", orders))).toEqual([
      "signal",
      "thread",
      "thread",
    ]);
    expect(await holding(store, fireText)).toEqual([]);
  });

  it("removes a memory with the versions it replaced, their files links and memory rows", async () => {
    const store = await database();
    const { query } = store;

    await applyMemory(store, add, { id: crypto.randomUUID() });
    await applyMemory(
      store,
      { action: "replace", personId: ann, by: "ai", replaces: bus, memory: note(busBoth) },
      { id: crypto.randomUUID() },
    );
    await applyMemory(
      store,
      {
        action: "add",
        personId: bob,
        by: "ai",
        memory: note(busBoth, { scopeId: null, fromSeq: null }),
        files: [{ fileId: foreign, kind: "reference" }],
      },
      { id: crypto.randomUUID() },
    );

    await fenced(query, busBoth);

    expect(await removedBy(query, () => purgeOne(query, ann, "memory", busBoth))).toEqual([
      ...Array(2).fill("memory"),
      ...Array(4).fill("memory_file"),
      ...Array(2).fill("thread"),
    ]);
  });

  it("removes the newer versions of a memory that a later version replaced", async () => {
    const store = await database();
    const { query } = store;

    await applyMemory(store, add, { id: crypto.randomUUID() });
    await applyMemory(
      store,
      { action: "replace", personId: ann, by: "ai", replaces: bus, memory: note(busBoth) },
      { id: crypto.randomUUID() },
    );

    await fenced(query, bus);
    await purgeOne(query, ann, "memory", bus);

    expect(await query("select id from memory where person_id = $1", [ann])).toEqual([]);
    expect(await query("select file_id from memory_file where person_id = $1", [ann])).toEqual([]);
  });

  it("scrubs a file to its marker and removes its memory links, once, and only the person's own", async () => {
    const store = await database();
    const { query } = store;

    await applyMemory(store, add, { id: crypto.randomUUID() });

    expect(await removedBy(query, () => purgeOne(query, ann, "file", prompt))).toEqual([
      "file",
      "memory_file",
    ]);
    expect(
      await query(`select key, purged_at is not null as purged from file where id = $1`, [prompt]),
    ).toEqual([{ key: null, purged: true }]);
    expect(await removedBy(query, () => purgeOne(query, ann, "file", prompt))).toEqual([]);
    expect(await removedBy(query, () => purgeOne(query, ann, "file", foreign))).toEqual([]);
  });

  it("removes an app with its versions, viewers, comments, receipts and blob rows", async () => {
    const store = await database();
    const { query } = store;

    await intend(query, "a");
    await intend(query, "a", bob);
    await createApp(store, newApp(), appRow());
    await createApp(
      store,
      newApp({ personId: bob, id: bobApp, slug: "bob", itemId: null }),
      appRow(),
    );
    await query(
      `insert into app_viewer (app_id, email)
       values ($1, 'bob@example.com'), ($2, 'ann@example.com')`,
      [flow, bobApp],
    );
    await query(
      `insert into app_comment (app_id, id, author, text, version)
       values ($1, gen_random_uuid(), $4, '好看', 1), ($2, gen_random_uuid(), $3, '讚', 1)`,
      [flow, bobApp, ann, bob],
    );
    await query(
      `insert into app_receipt (person_id, frame_id, kind, app_id)
       values ($4, gen_random_uuid(), 'comment', $1), ($3, gen_random_uuid(), 'comment', $2)`,
      [flow, bobApp, ann, bob],
    );
    await query(
      `insert into pending_bytes (person_id, key, bytes)
       values ($1, $3, 10), ($1, $4, 10), ($2, $5, 10)`,
      [ann, bob, `apps/${flow}/${"c".repeat(64)}`, `${ann}/upload`, `apps/${bobApp}/x`],
    );

    expect(await removedBy(query, () => purgeOne(query, ann, "app", flow))).toEqual([
      "app",
      "app_comment",
      "app_receipt",
      "app_version",
      "app_viewer",
      "pending_bytes",
    ]);
  });

  it("holds a purged app's slug for its owner only until the hold ends", async () => {
    const store = await database();
    const { query } = store;
    const bobFlow = newApp({ personId: bob, id: bobApp, itemId: null });

    await intend(query, "a");
    await intend(query, "a", bob);
    await createApp(store, newApp(), appRow());
    await purgeOne(query, ann, "app", flow);

    expect(await createApp(store, bobFlow, appRow())).toBeNull();

    await query("update app_slug_hold set held_until = now() - interval '1 second'");

    expect(await createApp(store, bobFlow, appRow())).not.toBeNull();
  });
});
