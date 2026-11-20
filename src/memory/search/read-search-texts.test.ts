import { describe, expect, it, vi } from "vitest";
import { chunkLength } from "../../seal";
import type { Store } from "../../store";
import { appendRow } from "../../thread/append-row";
import type { ThreadKind } from "../../thread/row";
import { ann, bob, database } from "../apply-memory/fixture";
import { readSearchTexts } from "./read-search-texts";

const megabyte = 2 ** 20;

const start = { seq: 0, at: 0 };

async function row(store: Store, personId: string, kind: ThreadKind, body: unknown) {
  await appendRow(store, { personId, id: crypto.randomUUID(), kind, body });
}

type PlanNode = {
  "Node Type": string;
  Output: string[];
  "Sort Space Used"?: number;
  Plans?: PlanNode[];
};

const nodesOf = (node: PlanNode): PlanNode[] => [node, ...(node.Plans ?? []).flatMap(nodesOf)];

const placesOf = (chunks: { seq: number; at: number; of: number }[]) =>
  chunks.map(({ seq, at, of }) => ({ seq, at, of }));

describe("readSearchTexts", () => {
  it("opens the chunks of the input, response and result rows between the seqs in (seq, at) order", async () => {
    const store = await database();

    await row(store, ann, "response", { text: "好，公車看 307" });
    await row(store, ann, "result", { text: "a ".repeat(chunkLength) });
    await row(store, ann, "question", { text: "公車？" });
    await row(store, ann, "response", { text: "今天天氣" });
    await row(store, bob, "input", { text: "公車" });

    const texts = async (personId: string, after: typeof start, untilSeq: number | null) =>
      (await readSearchTexts(store, personId, after, untilSeq, 4 * megabyte)).map(
        ({ seq, kind, at, of, text }) => ({ seq, kind, at, of, text: text.slice(0, 9) }),
      );

    expect(await texts(ann, { seq: 1, at: 0 }, 4)).toEqual([
      { seq: 3, kind: "response", at: 0, of: 1, text: "好，公車看 307" },
      { seq: 4, kind: "result", at: 0, of: 2, text: "a a a a a" },
      { seq: 4, kind: "result", at: 1, of: 2, text: "a a a a a" },
    ]);
    expect(await texts(ann, { seq: 4, at: 0 }, null)).toEqual([
      { seq: 4, kind: "result", at: 1, of: 2, text: "a a a a a" },
      { seq: 6, kind: "response", at: 0, of: 1, text: "今天天氣" },
    ]);
    expect(await texts(ann, { seq: 4, at: 1 }, null)).toEqual([
      { seq: 6, kind: "response", at: 0, of: 1, text: "今天天氣" },
    ]);
    expect(await texts(bob, start, null)).toEqual([
      { seq: 1, kind: "input", at: 0, of: 1, text: "公車" },
    ]);

    const joined = (await readSearchTexts(store, ann, { seq: 3, at: 0 }, 4, 4 * megabyte))
      .map(({ text }) => text)
      .join("");

    expect(joined).toBe("a ".repeat(chunkLength));
  });

  it("never selects ~, so thinking and the walked fields are never read", async () => {
    const store = await database();
    const query = vi.spyOn(store, "query");
    const open = vi.spyOn(store.vault, "open");

    await row(store, ann, "response", {
      text: "公車",
      thinking: "看 307",
      upTo: 1,
      read: { opened: [], context: "早安" },
    });

    const [{ rest, thought }] = await store.query<{ rest: string; thought: string }>(
      "select body ->> '~' as rest, body -> 'thinking' ->> 0 as thought from thread where person_id = $1 and seq = 3",
      [ann],
    );

    query.mockClear();
    open.mockClear();

    const read = await readSearchTexts(store, ann, { seq: 2, at: 0 }, null, megabyte);
    const selected = JSON.stringify(await query.mock.results[0]?.value);

    expect(read.map(({ seq, text }) => ({ seq, text }))).toEqual([{ seq: 3, text: "公車" }]);
    expect(selected).not.toContain(rest);
    expect(selected).not.toContain(thought);
    expect(selected).not.toContain('"~"');
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("does not return a row that has no text", async () => {
    const store = await database();

    await row(store, ann, "response", { thinking: "看 307" });
    await row(store, ann, "result", { text: "查了 306 的時刻" });

    const read = await readSearchTexts(store, ann, { seq: 2, at: 0 }, null, megabyte);

    expect(read.map(({ seq }) => seq)).toEqual([4]);
  });

  it("reads an at of Number.MAX_SAFE_INTEGER as past every chunk of the row", async () => {
    const store = await database();

    await row(store, ann, "result", { text: "a ".repeat(chunkLength) });
    await row(store, ann, "response", { text: "今天天氣" });

    const places = async (seq: number) =>
      placesOf(
        await readSearchTexts(store, ann, { seq, at: Number.MAX_SAFE_INTEGER }, null, megabyte),
      );

    expect(await places(3)).toEqual([{ seq: 4, at: 0, of: 1 }]);
    expect(await places(0)).toEqual([
      { seq: 1, at: 0, of: 1 },
      { seq: 3, at: 0, of: 2 },
      { seq: 3, at: 1, of: 2 },
      { seq: 4, at: 0, of: 1 },
    ]);
  });

  it("reads chunks up to the stored bytes of their tokens, and one chunk when it alone is larger", async () => {
    const store = await database();

    await row(store, ann, "response", { text: "好，公車看 307" });
    await row(store, ann, "result", { text: "查了 306 的時刻" });
    await row(store, ann, "response", { text: "今天天氣" });

    const [{ bytes }] = await store.query<{ bytes: number }>(
      `select sum(octet_length(body -> 'text' ->> 0))::int as bytes from thread
       where person_id = $1 and seq in (3, 4)`,
      [ann],
    );

    const seqs = async (limit: number) =>
      (await readSearchTexts(store, ann, { seq: 2, at: 0 }, null, limit)).map(({ seq }) => seq);

    expect(await seqs(bytes)).toEqual([3, 4]);
    expect(await seqs(bytes - 1)).toEqual([3]);
    expect(await seqs(1)).toEqual([3]);
  });

  it("reads a 1,000,000-unit result row as 4 chunks over 4 pages at 2 MiB", async () => {
    const store = await database();
    const text = "\u0001".repeat(1_000_000);

    vi.spyOn(console, "warn").mockImplementation(() => {});
    await row(store, ann, "result", { text });

    const pages: { seq: number; at: number; of: number }[][] = [];
    let after = { seq: 2, at: 0 };
    let read = "";

    for (;;) {
      const page = await readSearchTexts(store, ann, after, null, 2 * megabyte);
      const last = page.at(-1);

      if (!last) break;

      pages.push(placesOf(page));
      read += page.map(({ text: part }) => part).join("");
      after = last;
    }

    expect(pages).toEqual([0, 1, 2, 3].map((at) => [{ seq: 3, at, of: 4 }]));
    expect(read).toBe(text);
  });

  it("sorts only the chunk tokens it returns, never the text array of the row", async () => {
    const store = await database();

    vi.spyOn(console, "warn").mockImplementation(() => {});
    await row(store, ann, "result", { text: "\u0001".repeat(1_000_000) });

    const query = vi.spyOn(store, "query");
    const page = await readSearchTexts(store, ann, { seq: 3, at: 0 }, null, 2 * megabyte);
    const [sql, params] = query.mock.calls[0] ?? [];
    const tokens: { token: string }[] = await query.mock.results[0]?.value;
    const returned = tokens.reduce((sum, { token }) => sum + Buffer.byteLength(token), 0);

    const [{ "QUERY PLAN": plan }] = await store.query<{ "QUERY PLAN": [{ Plan: PlanNode }] }>(
      `explain (analyze, verbose, format json) ${sql}`,
      params,
    );

    const sorts = nodesOf(plan[0].Plan).filter(({ "Node Type": type }) =>
      ["Sort", "Incremental Sort", "WindowAgg"].includes(type),
    );

    expect(placesOf(page)).toEqual([{ seq: 3, at: 1, of: 4 }]);
    expect(sorts.length).toBeGreaterThan(0);

    for (const sort of sorts) {
      expect(sort.Output.join()).not.toContain("body");
      expect((sort["Sort Space Used"] ?? 0) * 1024).toBeLessThan(returned + 64 * 1024);
    }
  });
});
