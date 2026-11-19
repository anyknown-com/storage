import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { applyChange } from "../item/apply-change";
import type { ItemChange } from "../item/item";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { Store } from "../store";
import { checkedStore } from "./fixture";
import { appendRow } from "./append-row";
import { readQuestions } from "./read-questions";
import type { ThreadKind } from "./row";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const old = "00000000-0000-0000-0000-0000000000a1";
const byInput = "00000000-0000-0000-0000-0000000000a2";
const byAnswer = "00000000-0000-0000-0000-0000000000a3";
const byTalk = "00000000-0000-0000-0000-0000000000a4";
const oldAnswer = "00000000-0000-0000-0000-0000000000a5";
const house = "00000000-0000-0000-0000-0000000000b1";
const piano = "00000000-0000-0000-0000-0000000000b2";
const day = 24 * 60 * 60 * 1000;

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

function add(itemId: string): ItemChange {
  return {
    personId: ann,
    rowId: crypto.randomUUID(),
    op: "add",
    by: "ai",
    input: null,
    fields: [],
    item: {
      id: itemId,
      parentId: null,
      goal: true,
      title: "Move house",
      doneDefinition: null,
      owner: "ai",
      state: "todo",
      priority: "normal",
      startDate: null,
      dueDate: null,
      expireDate: null,
      said: [],
      rank: "a0",
    },
  };
}

describe("readQuestions", () => {
  it("returns open and recently answered questions with their answers, talk and stuck", async () => {
    const store = await database();

    const write = (kind: ThreadKind, body: unknown, id?: string, itemId?: string) =>
      appendRow(store, { personId: ann, id: id ?? crypto.randomUUID(), kind, itemId, body });

    await write("question", { title: "Old" }, old);
    await write("answer", { to: "question", target: old, by: "person" }, oldAnswer);
    await store.query("update thread set created_at = now() - interval '8 days' where id = $1", [
      oldAnswer,
    ]);
    await write("question", { title: "Open" });
    await write("question", { title: "Which table?" }, byInput);
    await write("input", { text: "one table", question: byInput });
    await write("response", { text: "ok", upTo: 5 });
    await write("question", { title: "Send it?" }, byAnswer);
    await write("answer", { to: "question", target: byAnswer, by: "person", choice: "once" });
    await write("question", { title: "Encrypt?" }, byTalk);
    await write("input", { text: "no encryption yet" });
    await write("response", { text: "noted", upTo: 10 });
    await write("answer", { to: "question", target: byTalk, by: "talk", input: 10 });
    await write("input", { text: "unrelated" });
    await write("response", { text: "sure", upTo: 13 });
    await applyChange(store, add(house));
    await write("result", { outcome: "no-progress", stuck: true }, undefined, house);
    await applyChange(store, add(piano));
    await write("result", { outcome: "no-progress", stuck: true }, undefined, piano);
    await write("input", { text: "try again" }, undefined, piano);
    await appendRow(store, { personId: bob, id: crypto.randomUUID(), kind: "question", body: {} });

    const rows = await readQuestions(store, ann, new Date(Date.now() - 7 * day));

    expect(rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 3, kind: "question" },
      { seq: 4, kind: "question" },
      { seq: 5, kind: "input" },
      { seq: 6, kind: "response" },
      { seq: 7, kind: "question" },
      { seq: 8, kind: "answer" },
      { seq: 9, kind: "question" },
      { seq: 10, kind: "input" },
      { seq: 11, kind: "response" },
      { seq: 12, kind: "answer" },
      { seq: 16, kind: "result" },
    ]);
  });
});
