import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { readOpenQuestions } from "./read-open-questions";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const open = "00000000-0000-0000-0000-0000000000a1";
const byInput = "00000000-0000-0000-0000-0000000000a2";
const byAnswer = "00000000-0000-0000-0000-0000000000a3";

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

  return store;
}

function row(personId: string, kind: "question" | "answer" | "input", body: unknown, id?: string) {
  return { personId, id: id ?? crypto.randomUUID(), kind, body };
}

describe("readOpenQuestions", () => {
  it("returns the question rows of the person with no answer of any form", async () => {
    const store = await database();

    await appendRow(store, row(ann, "question", { title: "Which table?" }, byInput));
    await appendRow(store, row(ann, "question", { title: "Encrypt?" }, open));
    await appendRow(store, row(ann, "question", { title: "Send it?" }, byAnswer));
    await appendRow(store, row(bob, "question", { title: "Bob's" }));
    await appendRow(store, row(ann, "input", { text: "one table", question: byInput }));
    await appendRow(store, row(ann, "answer", { to: "question", target: byAnswer, by: "lapse" }));

    expect((await readOpenQuestions(store, ann)).map(({ id }) => id)).toEqual([open]);
  });
});
