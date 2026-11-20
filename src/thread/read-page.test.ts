import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { chunkLength } from "../seal";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { appendRow } from "./append-row";
import { checkedStore } from "./fixture";
import { readBefore } from "./read-before";
import { readLatest } from "./read-latest";
import { readRows } from "./read-rows";
import type { ThreadRow } from "./row";

const ann = "00000000-0000-0000-0000-000000000001";

const pageBytes = 2 * 2 ** 20;

const fullChunk = (seq: number) => `${seq} `.padEnd(chunkLength, "word ");

async function database(): Promise<{ store: Store; selected: ThreadRow[][] }> {
  const db = new PGlite();
  const selected: ThreadRow[][] = [];

  const query: Query = async <Row>(sql: string, params?: unknown[]) => {
    const rows = (await db.query<Row>(sql, params)).rows;

    if (sql.includes("reach")) selected.push(rows as ThreadRow[]);

    return rows;
  };

  const store = await checkedStore(query);

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return { store, selected };
}

const bytesOf = async (store: Store, rows: ThreadRow[]) => {
  const [{ bytes }] = await store.query<{ bytes: number }>(
    "select coalesce(sum(octet_length(body::text)), 0)::int as bytes from thread where person_id = $1 and seq = any($2)",
    [ann, rows.map(({ seq }) => seq)],
  );

  return bytes!;
};

const joined = (pages: ThreadRow[][]) =>
  pages.flat().map(({ seq, body }) => ({ seq, text: (body as { text: string }).text }));

const seqsOf = (rows: ThreadRow[]) => rows.map(({ seq }) => seq);

describe("a thread page", () => {
  it("holds at most the page bytes of stored body, and the pages joined are the thread in order", async () => {
    const { store } = await database();

    for (let seq = 1; seq <= 100; seq++)
      await appendRow(store, {
        personId: ann,
        id: crypto.randomUUID(),
        kind: "input",
        body: { text: fullChunk(seq) },
      });

    const newestFirst: ThreadRow[][] = [
      await readLatest(store, ann, 100, undefined, [], pageBytes),
    ];

    while (newestFirst.at(-1)!.length > 0)
      newestFirst.push(
        await readBefore(store, ann, newestFirst.at(-1)![0]!.seq, 100, [], pageBytes),
      );

    const oldestFirst: ThreadRow[][] = [await readRows(store, ann, 0, 100, [], pageBytes)];

    while (oldestFirst.at(-1)!.length > 0)
      oldestFirst.push(
        await readRows(store, ann, oldestFirst.at(-1)!.at(-1)!.seq, 100, [], pageBytes),
      );

    for (const pages of [newestFirst, oldestFirst]) {
      expect(pages.length).toBeGreaterThan(10);

      for (const page of pages.slice(0, -1)) {
        expect(page.length).toBeGreaterThan(1);
        expect(await bytesOf(store, page)).toBeLessThanOrEqual(pageBytes);
      }
    }

    const thread = [...Array(100).keys()].map((at) => ({ seq: at + 1, text: fullChunk(at + 1) }));

    expect(joined(newestFirst.toReversed())).toEqual(thread);
    expect(joined(oldestFirst)).toEqual(thread);
    expect(newestFirst[0]!.at(-1)!.seq).toBe(100);
  });

  it("sends every apart key of a body alone over the page bytes as its count, also a key of one token", async () => {
    const { store, selected } = await database();
    const control = "\u0001".repeat(chunkLength);

    for (const [kind, body] of [
      ["input", { text: "寫長一點" }],
      ["response", { text: control, thinking: control, upTo: 1 }],
      ["input", { text: "好" }],
    ] as const)
      await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind, body });

    const reads = [
      () => readLatest(store, ann, 10, undefined, [], pageBytes),
      () => readBefore(store, ann, 4, 10, [], pageBytes),
      () => readRows(store, ann, 0, 10, [], pageBytes),
    ];

    for (const read of reads) {
      selected.length = 0;

      const rows = await read();

      expect(selected[0]!.find(({ seq }) => seq === 2)?.body).toEqual({
        upTo: 1,
        chunks: { text: 1, thinking: 1 },
      });
      expect(rows.map(({ seq, body }) => ({ seq, body }))).toEqual([
        { seq: 1, body: { text: "寫長一點" } },
        { seq: 2, body: { upTo: 1, chunks: { text: 1, thinking: 1 } } },
        { seq: 3, body: { text: "好" } },
      ]);
    }

    expect((await readLatest(store, ann, 10))[1]?.body).toEqual({
      text: control,
      thinking: control,
      upTo: 1,
    });
  });

  it("comes as a row alone when its body is over the page bytes outside the apart keys", async () => {
    const { store } = await database();

    for (const [kind, body] of [
      ["input", { text: "一" }],
      ["response", { text: "二", upTo: 1, note: "x".repeat(pageBytes) }],
      ["input", { text: "三" }],
    ] as const)
      await appendRow(store, { personId: ann, id: crypto.randomUUID(), kind, body });

    expect(seqsOf(await readLatest(store, ann, 10, undefined, [], pageBytes))).toEqual([3]);
    expect(seqsOf(await readBefore(store, ann, 3, 10, [], pageBytes))).toEqual([2]);
    expect(seqsOf(await readBefore(store, ann, 2, 10, [], pageBytes))).toEqual([1]);
    expect(seqsOf(await readRows(store, ann, 0, 10, [], pageBytes))).toEqual([1]);
    expect(seqsOf(await readRows(store, ann, 1, 10, [], pageBytes))).toEqual([2]);
    expect(seqsOf(await readRows(store, ann, 2, 10, [], pageBytes))).toEqual([3]);
  });
});
