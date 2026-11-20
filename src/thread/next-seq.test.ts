import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { appendFeedback } from "../app/comment/append-feedback";
import { applyMemory } from "../memory/apply-memory/apply-memory";
import { ann, bus, database, goal, note, run } from "../memory/apply-memory/fixture";
import { applyMemoryAnswer } from "../memory/apply-memory-answer/apply-memory-answer";
import type { MemoryAnswerChange } from "../memory/apply-memory-answer/memory-answer-change";
import type { MemoryChange } from "../memory/memory";
import { migrate } from "../migrate";
import { createPurgeJob } from "../purge/job/create-purge-job";
import { append } from "../purge/one/fixture";
import { purgeOne, type PurgeOneWhat } from "../purge/one/purge-one";
import type { Query } from "../query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { appendAnswer } from "./append-answer";
import { appendRow } from "./append-row";

const flow = "00000000-0000-0000-0000-0000000000e1";
const gone = "00000000-0000-0000-0000-0000000000e2";
const orders = "00000000-0000-0000-0000-0000000000e3";
const src = new URL("../", import.meta.url);
const postgres = process.env.TEST_POSTGRES_URL;

const empty = { keys: [], prefixes: [], appIds: [], workspaceScopes: [], authUserIds: [] };

async function withApps(): Promise<Store> {
  const store = await database();

  for (const [id, slug] of [
    [flow, "flow"],
    [gone, "gone"],
  ]) {
    await store.query(
      "insert into app (id, person_id, slug, title, version) values ($1, $2, $3, $4, 1)",
      [id, ann, slug, await store.vault.seal(ann, slug)],
    );
  }

  return store;
}

function response(text = "好") {
  return { personId: ann, id: crypto.randomUUID(), kind: "response" as const, body: { text } };
}

async function feedback(store: Store, appId = flow): Promise<number> {
  const written = await appendFeedback(store, {
    personId: ann,
    appId,
    frameId: crypto.randomUUID(),
    version: 1,
    text: "按鈕改藍色",
    target: { kind: "page" },
  });

  return written!.row.seq;
}

const newestOf: Record<
  Exclude<PurgeOneWhat, "file">,
  (store: Store) => Promise<[number, string]>
> = {
  memory: async (store) => {
    const memory: MemoryChange = {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(bus),
      files: [],
    };

    const write = await applyMemory(store, memory, { id: crypto.randomUUID() });

    return [write!.row.seq, bus];
  },
  signal: async (store) => {
    const hook = { contentType: "text/plain", event: null, agent: null, body: "新訂單" };
    const fire = { signalId: orders, cause: "hook", at: "2026-11-20T08:00:00Z", hook };

    return [await append(store, ann, "fire", fire), orders];
  },
  app: async (store) => [await feedback(store, gone), gone],
};

async function purged(store: Store, what: PurgeOneWhat, target: string) {
  const job = { personId: ann, id: crypto.randomUUID(), what, target, inventory: empty };

  await createPurgeJob(store.query, job);
  await purgeOne(store.query, ann, what, target);
}

async function withoutNextSeq(): Promise<string[]> {
  const files = (await readdir(src, { recursive: true })).filter(
    (file) => file.endsWith(".ts") && !file.endsWith(".test.ts"),
  );

  const texts = await Promise.all(
    files.map(async (file) => ({ file, text: await readFile(new URL(file, src), "utf8") })),
  );

  return texts
    .filter(
      ({ text }) => /insert into thread\s*\(/.test(text) && !text.includes("thread_next_seq("),
    )
    .map(({ file }) => file);
}

const queryOf =
  (client: Client): Query =>
  async <Row>(sql: string, params?: unknown[]) =>
    (await client.query(sql, params)).rows as Row[];

async function waitingOnLock(query: Query) {
  const [{ waiting }] = await query<{ waiting: number }>(
    `select count(*)::int as waiting from pg_stat_activity
     where datname = current_database() and wait_event_type = 'Lock'`,
  );

  if (waiting > 0) return;

  await new Promise((resolve) => setTimeout(resolve, 20));
  await waitingOnLock(query);
}

describe("thread_next_seq", () => {
  it("is called by every storage statement that inserts into thread", async () => {
    expect(await withoutNextSeq()).toEqual([]);
  });

  it.each(["memory", "signal", "app"] as const)(
    "gives no seq back after a %s purge deletes the newest row",
    async (what) => {
      const store = await withApps();
      const [deleted, target] = await newestOf[what](store);

      await purged(store, what, target);

      const rows = store.query("select seq from thread where person_id = $1 and seq = $2", [
        ann,
        deleted,
      ]);

      expect(await rows).toEqual([]);
      expect((await appendRow(store, response())).seq).toBeGreaterThan(deleted);
      expect(await feedback(store)).toBeGreaterThan(deleted + 1);
    },
  );

  it("reserves an answer and its extras as one range that a replay keeps", async () => {
    const store = await withApps();

    const question = await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "question",
      body: { kind: "agree", title: "Send the mail?" },
    });

    const answer = {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "answer" as const,
      body: { to: "question", target: question.id, by: "person", choice: "yes", input: null },
    };

    const extras = [
      { id: crypto.randomUUID(), kind: "response" as const, body: { text: "寄了" } },
      { id: crypto.randomUUID(), kind: "response" as const, body: { text: "也存了" } },
    ];

    const written = await appendAnswer(store, answer, extras, false);

    if (written === "deleting") throw new Error("refused while deleting");

    const { row, extra } = written;
    const last = row.seq + 2;

    expect(extra.map(({ seq }) => seq)).toEqual([row.seq + 1, last]);
    expect(await appendAnswer(store, answer, extras, false)).toEqual(written);

    const [next, fed] = await Promise.all([appendRow(store, response()), feedback(store)]);

    expect(next.seq).toBeGreaterThan(last);
    expect(fed).toBeGreaterThan(last);
  });

  it("reserves a memory answer and its revision as one range that a replay keeps", async () => {
    const store = await withApps();

    const input = {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input" as const,
      itemId: goal,
      body: { text: "對", question: crypto.randomUUID(), option: "yes" },
    };

    const change: MemoryAnswerChange = {
      action: "add",
      memory: note(crypto.randomUUID(), { source: "person" }),
    };

    const row = { id: crypto.randomUUID(), runId: run };
    const written = await applyMemoryAnswer(store, input, change, row);

    if (written === "deleting") throw new Error("refused while deleting");

    const seq = written.input.seq + 1;

    expect(written.write?.row.seq).toBe(seq);
    expect(written.write?.memory).toMatchObject({ seq, fromSeq: written.input.seq });
    expect(await applyMemoryAnswer(store, input, change, row)).toEqual(written);

    const [next, fed] = await Promise.all([appendRow(store, response()), feedback(store)]);

    expect(next.seq).toBeGreaterThan(seq);
    expect(fed).toBeGreaterThan(seq);
  });

  it.skipIf(!postgres)(
    "commits the seqs of two Postgres connections in order, the second waits for the first",
    async () => {
      const admin = new Client(postgres);
      const name = `seq_${crypto.randomUUID().replaceAll("-", "")}`;
      const url = new URL(postgres!);

      await admin.connect();
      await admin.query(`create database ${name}`);
      url.pathname = `/${name}`;

      const first = new Client(url.toString());
      const second = new Client(url.toString());

      try {
        await Promise.all([first.connect(), second.connect()]);

        const one = await testStore(queryOf(first));
        const two = await testStore(queryOf(second));

        await migrate(one.query);
        await one.query("insert into person (id, email) values ($1, 'ann@example.com')", [ann]);
        await first.query("begin");
        await second.query("begin");

        const earlier = await appendRow(one, response("一"));
        let landed = false;

        const later = appendRow(two, response("二")).then((stored) => {
          landed = true;

          return stored;
        });

        await waitingOnLock(one.query);

        expect(landed).toBe(false);

        await first.query("commit");

        const stored = await later;

        await second.query("commit");

        expect(stored.seq).toBe(earlier.seq + 1);
      } finally {
        await Promise.all([first.end(), second.end()]);
        await admin.query(`drop database ${name}`);
        await admin.end();
      }
    },
  );
});
