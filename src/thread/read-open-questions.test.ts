import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import type { Query } from "../query";
import { appendRow } from "./append-row";
import { readOpenQuestions } from "./read-open-questions";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const open = "00000000-0000-0000-0000-0000000000a1";
const byInput = "00000000-0000-0000-0000-0000000000a2";
const byAnswer = "00000000-0000-0000-0000-0000000000a3";

async function database(): Promise<Query> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return query;
}

function row(personId: string, kind: "question" | "answer" | "input", body: unknown, id?: string) {
  return { personId, id: id ?? crypto.randomUUID(), kind, body };
}

describe("readOpenQuestions", () => {
  it("returns the question rows of the person with no answer of any form", async () => {
    const query = await database();

    await appendRow(query, row(ann, "question", { title: "Which table?" }, byInput));
    await appendRow(query, row(ann, "question", { title: "Encrypt?" }, open));
    await appendRow(query, row(ann, "question", { title: "Send it?" }, byAnswer));
    await appendRow(query, row(bob, "question", { title: "Bob's" }));
    await appendRow(query, row(ann, "input", { text: "one table", question: byInput }));
    await appendRow(query, row(ann, "answer", { to: "question", target: byAnswer, by: "lapse" }));

    expect((await readOpenQuestions(query, ann)).map(({ id }) => id)).toEqual([open]);
  });
});
