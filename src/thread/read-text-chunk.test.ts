import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { NotAChunkError } from "../seal";
import type { Store } from "../store";
import { appendRow } from "./append-row";
import type { ChunkKey } from "./chunked-body";
import { checkedStore } from "./fixture";
import { readTextChunk } from "./read-text-chunk";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";

const longText = "word ".repeat(200_000);

async function database(): Promise<Store> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  const store = await checkedStore(query);

  await migrate(query);
  await store.query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);
  await appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "response",
    body: { text: longText, upTo: 1 },
  });
  await appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "result",
    body: { text: "好", thinking: longText, stuck: false },
  });

  return store;
}

describe("readTextChunk", () => {
  it("gives each part of the text, which join to the text", async () => {
    const store = await database();
    const parts = [];

    for (let at = 0; at < 4; at++) parts.push(await readTextChunk(store, ann, 1, "text", at));

    expect(
      parts.map((part) => part && { seq: part.seq, key: part.key, at: part.at, of: part.of }),
    ).toEqual([...Array(4).keys()].map((at) => ({ seq: 1, key: "text", at, of: 4 })));
    expect(parts.map((part) => part?.text).join("")).toBe(longText);
  });

  it("gives each part of a thinking, which join to the thinking", async () => {
    const store = await database();
    const parts = [];

    for (let at = 0; at < 4; at++) parts.push(await readTextChunk(store, ann, 2, "thinking", at));

    expect(parts.map((part) => part && { key: part.key, at: part.at, of: part.of })).toEqual(
      [...Array(4).keys()].map((at) => ({ key: "thinking", at, of: 4 })),
    );
    expect(parts.map((part) => part?.text).join("")).toBe(longText);
    await expect(readTextChunk(store, ann, 1, "thinking", 0)).rejects.toThrow("no chunk 0");
  });

  it("gives null for a row the person does not hold", async () => {
    const store = await database();

    expect(await readTextChunk(store, bob, 1, "text", 0)).toBeNull();
    expect(await readTextChunk(store, ann, 3, "text", 0)).toBeNull();
  });

  it("refuses an at past the end and a key that is not apart", async () => {
    const store = await database();

    await expect(readTextChunk(store, ann, 1, "text", 8)).rejects.toThrow("no chunk 8");
    await expect(readTextChunk(store, ann, 1, "text", -1)).rejects.toThrow("no chunk -1");
    await expect(readTextChunk(store, ann, 1, "text", Number.MAX_SAFE_INTEGER)).rejects.toThrow(
      `no chunk ${Number.MAX_SAFE_INTEGER}`,
    );
    await expect(readTextChunk(store, ann, 1, "upTo" as ChunkKey, 0)).rejects.toThrow(
      "not sealed apart",
    );
  });

  it("refuses a token that was swapped with another", async () => {
    const store = await database();

    await store.query(
      `update thread set body = jsonb_set(jsonb_set(body, '{text,0}', body -> 'text' -> 1), '{text,1}', body -> 'text' -> 0)
        where person_id = $1 and seq = 1`,
      [ann],
    );

    await expect(readTextChunk(store, ann, 1, "text", 0)).rejects.toThrow(NotAChunkError);
    await expect(readTextChunk(store, ann, 1, "text", 1)).rejects.toThrow(NotAChunkError);
  });
});
