import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { isToken, type Json } from "../seal";
import type { Store } from "../store";
import { appendRow } from "./append-row";
import { checkedStore } from "./fixture";
import { readBefore } from "./read-before";
import { readLatest } from "./read-latest";
import { readRow } from "./read-row";
import { readRows } from "./read-rows";

const ann = "00000000-0000-0000-0000-000000000001";
const long = "00000000-0000-0000-0000-0000000000a1";

const longText = "word ".repeat(200_000);

const longThought = "hmm ".repeat(250_000);

async function database(): Promise<{ store: Store; selected: unknown[] }> {
  const db = new PGlite();
  const selected: unknown[] = [];

  const query: Query = async <Row>(sql: string, params?: unknown[]) => {
    const rows = (await db.query<Row>(sql, params)).rows;

    if (sql.includes("chunks")) selected.push(...rows);

    return rows;
  };

  const store = await checkedStore(query);

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);
  await appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "input",
    body: { text: "寫長一點" },
  });
  await appendRow(store, {
    personId: ann,
    id: long,
    kind: "response",
    body: { text: longText, upTo: 1, thinking: "想一下" },
  });
  await appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "input",
    body: { text: "好" },
  });
  await appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "result",
    body: { text: longText, thinking: longThought, stuck: false },
  });

  return { store, selected };
}

const holdsAToken = (value: unknown): boolean =>
  Array.isArray(value)
    ? value.some(holdsAToken)
    : typeof value === "object" && value !== null
      ? Object.entries(value).some(([key, child]) => key !== "~" && holdsAToken(child))
      : isToken(value as Json);

describe("the thread readers", () => {
  it("send a text of more than one chunk as its count, and a row of one chunk whole", async () => {
    const { store, selected } = await database();

    const reads = [
      () => readLatest(store, ann, 10),
      () => readBefore(store, ann, 4, 10),
      () => readRows(store, ann, 0),
      async () => [await readRow(store, ann, long)],
    ];

    for (const read of reads) {
      selected.length = 0;

      const rows = await read();
      const stored = selected.find((row) => (row as { seq: number }).seq === 2) as { body: object };

      expect(stored.body).toEqual({
        upTo: 1,
        thinking: [expect.any(String)],
        chunks: { text: 4 },
      });
      expect(holdsAToken({ ...stored.body, thinking: null })).toBe(false);
      expect(rows.find((row) => row?.seq === 2)?.body).toEqual({
        upTo: 1,
        thinking: "想一下",
        chunks: { text: 4 },
      });
    }

    expect((await readLatest(store, ann, 10)).map(({ body }) => body)).toEqual([
      { text: "寫長一點" },
      { upTo: 1, thinking: "想一下", chunks: { text: 4 } },
      { text: "好" },
      { stuck: false, chunks: { text: 4, thinking: 4 } },
    ]);
  });

  it("send a long thinking as its count, with no token", async () => {
    const { store, selected } = await database();

    const reads = [
      () => readLatest(store, ann, 10),
      () => readBefore(store, ann, 5, 10),
      () => readRows(store, ann, 0),
    ];

    for (const read of reads) {
      selected.length = 0;

      await read();

      const stored = selected.find((row) => (row as { seq: number }).seq === 4) as { body: object };

      expect(stored.body).toEqual({ stuck: false, chunks: { text: 4, thinking: 4 } });
      expect(holdsAToken(stored.body)).toBe(false);
    }
  });
});
