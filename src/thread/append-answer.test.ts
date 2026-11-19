import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { appendAnswer } from "./append-answer";
import { markDeleting } from "../person-plan/mark-deleting";
import { appendRow } from "./append-row";
import { readRows } from "./read-rows";

const ann = "00000000-0000-0000-0000-000000000001";
const question = "00000000-0000-0000-0000-0000000000a1";
const lapse = "00000000-0000-0000-0000-0000000000a2";
const permission = "00000000-0000-0000-0000-0000000000a3";

async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);
  await appendRow(query, {
    personId: ann,
    id: question,
    kind: "question",
    body: { kind: "agree", title: "Send the mail?" },
  });

  return query;
}

function answer(id: string, choice: string | null, by = "person") {
  return {
    personId: ann,
    id,
    kind: "answer" as const,
    body: { to: "question", target: question, by, choice, input: null },
  };
}

const grant = { id: permission, kind: "answer" as const, body: { grant: "always" } };

async function appended(answering: ReturnType<typeof appendAnswer>) {
  const result = await answering;

  if (result === "deleting") throw new Error("refused while deleting");

  return result;
}

describe("appendAnswer", () => {
  it.each([
    ["a string", "always"],
    ["an array", ["always", 1]],
  ])("stores %s body as it was given", async (_, body) => {
    const query = await database();
    const id = crypto.randomUUID();

    const { row } = await appended(appendAnswer(query, { ...answer(id, null), body }, [], false));

    expect(row).toMatchObject({ id, body });
    expect((await readRows(query, ann, 0)).map((stored) => stored.body)).toEqual([
      expect.anything(),
      body,
    ]);
  });

  it("stores the answer and the extra rows after it in one statement", async () => {
    const query = await database();
    const id = crypto.randomUUID();

    const { row, extra } = await appended(appendAnswer(query, answer(id, "always"), [grant], true));

    expect(row).toMatchObject({ id, seq: 2, kind: "answer" });
    expect(extra).toMatchObject([{ id: permission, seq: 3, body: { grant: "always" } }]);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2, 3]);
  });

  it("stores no lapse after a person answer and returns that answer", async () => {
    const query = await database();
    const tapped = await appendRow(query, answer(crypto.randomUUID(), "once"));

    const { row, extra } = await appended(
      appendAnswer(query, answer(lapse, null, "lapse"), [grant], true),
    );

    expect(row).toEqual(tapped);
    expect(extra).toEqual([]);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("counts an input that names the question as its answer", async () => {
    const query = await database();

    const said = await appendRow(query, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text: "a table", question },
    });

    const { row } = await appended(appendAnswer(query, answer(lapse, null, "lapse"), [], true));

    expect(row).toEqual(said);
  });

  it("stores one of two once answers in a row", async () => {
    const query = await database();

    const first = await appended(
      appendAnswer(query, answer(crypto.randomUUID(), "once"), [], true),
    );

    const second = await appendAnswer(query, answer(crypto.randomUUID(), "no"), [grant], true);

    expect(second).toEqual({ row: first.row, extra: [] });
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("returns the stored rows for a known id before the once rule", async () => {
    const query = await database();
    const id = crypto.randomUUID();
    const stored = await appendAnswer(query, answer(id, "always"), [grant], true);

    const replayed = await appendAnswer(query, answer(id, "always"), [grant], true);

    expect(replayed).toEqual(stored);
    expect((await readRows(query, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2, 3]);
  });

  it("stores a later answer without once", async () => {
    const query = await database();

    await appendAnswer(query, answer(crypto.randomUUID(), "once"), [], true);
    const id = crypto.randomUUID();

    const { row } = await appended(appendAnswer(query, answer(id, "no"), [], false));

    expect(row).toMatchObject({ id, seq: 3 });
  });

  it("stores no person answer and says deleting while the person is marked deleting", async () => {
    const query = await database();

    await markDeleting(query, ann);

    expect(await appendAnswer(query, answer(crypto.randomUUID(), "always"), [grant], true)).toBe(
      "deleting",
    );
    expect((await readRows(query, ann, 0)).map(({ id }) => id)).toEqual([question]);
  });

  it("still stores a lapse answer while the person is marked deleting", async () => {
    const query = await database();

    await markDeleting(query, ann);

    const { row } = await appended(appendAnswer(query, answer(lapse, null, "lapse"), [], true));

    expect(row).toMatchObject({ id: lapse, seq: 2 });
  });
});
