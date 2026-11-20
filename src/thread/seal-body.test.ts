import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, vi } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { chunkLength, isToken, type Json, textCutMarker, textLimit } from "../seal";
import type { Store } from "../store";
import { appendRow } from "./append-row";
import { checkedStore } from "./fixture";
import { openRow } from "./open-row";
import { readRow } from "./read-row";
import { columns, type ThreadRow } from "./row";

const ann = "00000000-0000-0000-0000-000000000001";
const answer = "00000000-0000-0000-0000-0000000000a1";
const note = "00000000-0000-0000-0000-0000000000a2";

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());
  const store = await checkedStore(query);

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return store;
}

const storedBody = async (store: Store, id: string) => {
  const [row] = await store.query<{ body: Record<string, Json> }>(
    "select body from thread where person_id = $1 and id = $2",
    [ann, id],
  );

  return row.body;
};

describe("sealBody", () => {
  it("stores the text of a response as a chunk array and openRow gives the body back", async () => {
    const store = await database();
    const body = { text: "a ".repeat(chunkLength), thinking: "why", upTo: 3 };

    await appendRow(store, { personId: ann, id: answer, kind: "response", body });

    const stored = await storedBody(store, answer);

    expect(stored.text).toHaveLength(2);
    expect((stored.text as Json[]).every(isToken)).toBe(true);
    expect(stored.thinking).toHaveLength(1);
    expect(isToken((stored.thinking as Json[])[0])).toBe(true);
    expect(stored["~"]).toBeUndefined();
    expect(stored.upTo).toBe(3);

    const [row] = await store.query<ThreadRow>(`select ${columns} from thread where id = $1`, [
      answer,
    ]);

    expect((await openRow(store, ann, row)).body).toEqual(body);
    expect((await readRow(store, ann, answer))?.body).toEqual({
      thinking: "why",
      upTo: 3,
      chunks: { text: 2 },
    });
  });

  it("stores a long thinking as chunks outside ~ and keeps a null thinking in ~", async () => {
    const store = await database();
    const thinking = "word ".repeat(200_000);
    const long = { text: "好", thinking, stuck: false };
    const none = { text: "好", thinking: null, upTo: 3 };

    await appendRow(store, { personId: ann, id: answer, kind: "result", body: long });
    await appendRow(store, { personId: ann, id: note, kind: "response", body: none });

    const storedLong = await storedBody(store, answer);
    const storedNone = await storedBody(store, note);

    expect(storedLong.thinking).toHaveLength(4);
    expect((storedLong.thinking as Json[]).every(isToken)).toBe(true);
    expect(storedLong["~"]).toBeUndefined();
    expect(storedNone.thinking).toBeUndefined();
    expect(isToken(storedNone["~"])).toBe(true);

    const rows = await store.query<ThreadRow>(`select ${columns} from thread order by seq`);

    expect((await openRow(store, ann, rows[0])).body).toEqual(long);
    expect((await openRow(store, ann, rows[1])).body).toEqual(none);
    expect((await readRow(store, ann, answer))?.body).toEqual({
      text: "好",
      stuck: false,
      chunks: { thinking: 4 },
    });
  });

  it("cuts a 2,000,000-unit text and thinking to the limit with the marker and logs ids only", async () => {
    const store = await database();
    const long = "word ".repeat(400_000);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    await appendRow(store, {
      personId: ann,
      id: answer,
      kind: "response",
      body: { text: long, thinking: long, upTo: 3 },
    });

    const [row] = await store.query<ThreadRow>(`select ${columns} from thread where id = $1`, [
      answer,
    ]);

    const { text, thinking, upTo } = (await openRow(store, ann, row)).body as Record<string, Json>;
    const kept = long.slice(0, textLimit - textCutMarker.length) + textCutMarker;

    expect(text).toHaveLength(textLimit);
    expect(text).toBe(kept);
    expect(thinking).toBe(kept);
    expect(upTo).toBe(3);
    expect(warn.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
      { code: "text-cut-at-limit", personId: ann, kind: "response", key: "text" },
      { code: "text-cut-at-limit", personId: ann, kind: "response", key: "thinking" },
    ]);
    warn.mockRestore();
  });

  it("does not split a surrogate pair at the cut", async () => {
    const store = await database();
    const end = textLimit - textCutMarker.length;
    const text = `${"-".repeat(end - 1)}😀${"-".repeat(10)}`;

    await appendRow(store, { personId: ann, id: answer, kind: "result", body: { text } });

    const [row] = await store.query<ThreadRow>(`select ${columns} from thread where id = $1`, [
      answer,
    ]);

    const stored = (await openRow(store, ann, row)).body as { text: string };

    expect(stored.text).toBe(`${"-".repeat(end - 1)}${textCutMarker}`);
    expect(/[\ud800-\udfff]/.test(stored.text)).toBe(false);
  });

  it("keeps a text at the limit and does not cut an input", async () => {
    const store = await database();
    const atLimit = "-".repeat(textLimit);
    const over = "-".repeat(textLimit + 1);

    await appendRow(store, {
      personId: ann,
      id: answer,
      kind: "response",
      body: { text: atLimit },
    });
    await appendRow(store, { personId: ann, id: note, kind: "input", body: { text: over } });

    const rows = await store.query<ThreadRow>(`select ${columns} from thread order by seq`);

    expect((await openRow(store, ann, rows[0])).body).toEqual({ text: atLimit });
    expect((await openRow(store, ann, rows[1])).body).toEqual({ text: over });
  });

  it("seals the text of a kind without apart paths into the rest", async () => {
    const store = await database();
    const body = { text: "remember 307" };

    await appendRow(store, { personId: ann, id: note, kind: "outline", body });

    const stored = await storedBody(store, note);

    expect(stored.text).toBeUndefined();
    expect(isToken(stored["~"])).toBe(true);
    expect((await readRow(store, ann, note))?.body).toEqual(body);
  });
});
