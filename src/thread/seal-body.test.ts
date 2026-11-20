import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { chunkLength, isToken, type Json } from "../seal";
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
    const thinking = "word ".repeat(400_000);
    const long = { text: "好", thinking, stuck: false };
    const none = { text: "好", thinking: null, upTo: 3 };

    await appendRow(store, { personId: ann, id: answer, kind: "result", body: long });
    await appendRow(store, { personId: ann, id: note, kind: "response", body: none });

    const storedLong = await storedBody(store, answer);
    const storedNone = await storedBody(store, note);

    expect(storedLong.thinking).toHaveLength(8);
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
      chunks: { thinking: 8 },
    });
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
