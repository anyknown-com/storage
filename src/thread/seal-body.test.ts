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
    expect(isToken(stored["~"])).toBe(true);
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
