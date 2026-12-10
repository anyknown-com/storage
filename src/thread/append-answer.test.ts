import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Store } from "../store";
import { appendAnswer } from "./append-answer";
import { checkedStore } from "./fixture";
import { markDeleting } from "../person-plan/mark-deleting";
import { appendRow } from "./append-row";
import { readRows } from "./read-rows";
import { createSubThread } from "../sub-thread/create-sub-thread";
import { readSubThread } from "../sub-thread/read-sub-thread";

const ann = "00000000-0000-0000-0000-000000000001";
const question = "00000000-0000-0000-0000-0000000000a1";
const lapse = "00000000-0000-0000-0000-0000000000a2";
const permission = "00000000-0000-0000-0000-0000000000a3";
const task = "00000000-0000-0000-0000-0000000000c1";

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());
  const store = await checkedStore(query);

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);
  await appendRow(store, {
    personId: ann,
    id: question,
    kind: "question",
    body: { kind: "agree", title: "Send the mail?" },
  });

  return store;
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
    const store = await database();
    const id = crypto.randomUUID();

    const { row } = await appended(appendAnswer(store, { ...answer(id, null), body }, [], false));

    expect(row).toMatchObject({ id, body });
    expect((await readRows(store, ann, 0)).map((stored) => stored.body)).toEqual([
      expect.anything(),
      body,
    ]);
  });

  it("stores the answer and the extra rows after it in one statement", async () => {
    const store = await database();
    const id = crypto.randomUUID();

    const { row, extra } = await appended(appendAnswer(store, answer(id, "always"), [grant], true));

    expect(row).toMatchObject({ id, seq: 2, kind: "answer" });
    expect(extra).toMatchObject([{ id: permission, seq: 3, body: { grant: "always" } }]);
    expect((await readRows(store, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2, 3]);
  });

  it("stores the answer and its extra rows in the sub-thread of the question", async () => {
    const store = await database();
    const asked = crypto.randomUUID();
    const body = { to: "question", target: asked, by: "person", choice: "once", input: null };
    const extras = [{ ...grant, subThreadId: task }];

    await createSubThread(store, { personId: ann, id: task, title: "Trip", kind: "task" });
    await appendRow(store, { personId: ann, id: asked, kind: "question", subThreadId: task, body });

    const { row, extra } = await appended(
      appendAnswer(store, { ...answer(crypto.randomUUID(), "once"), body }, extras, true),
    );

    expect([row, ...extra]).toMatchObject([{ subThreadId: task }, { subThreadId: task }]);
    expect(await readSubThread(store, ann, task)).toMatchObject({ lastSeq: extra[0]?.seq });
  });

  it("stores no lapse after a person answer and returns that answer", async () => {
    const store = await database();
    const tapped = await appendRow(store, answer(crypto.randomUUID(), "once"));

    const { row, extra } = await appended(
      appendAnswer(store, answer(lapse, null, "lapse"), [grant], true),
    );

    expect(row).toEqual(tapped);
    expect(extra).toEqual([]);
    expect((await readRows(store, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("counts an input that names the question as its answer", async () => {
    const store = await database();

    const said = await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text: "a table", question },
    });

    const { row } = await appended(appendAnswer(store, answer(lapse, null, "lapse"), [], true));

    expect(row).toEqual(said);
  });

  it("stores an input with answers of more questions that point at the input", async () => {
    const store = await database();
    const id = crypto.randomUUID();
    const body = { text: "not yet", question };
    const more = { id: lapse, kind: "answer" as const, body: answer(lapse, null, "talk").body };

    const { row, extra } = await appended(
      appendAnswer(store, { personId: ann, id, kind: "input", body }, [more], false),
    );

    expect(row).toMatchObject({ id, seq: 2, body: { text: "not yet" } });
    expect(extra).toMatchObject([{ id: lapse, seq: 3, body: { by: "talk", input: 2 } }]);
  });

  it("stores no input with answers while the person is marked deleting", async () => {
    const store = await database();
    const input = { personId: ann, id: crypto.randomUUID(), kind: "input" as const };

    await markDeleting(store, ann);

    expect(await appendAnswer(store, { ...input, body: { text: "no" } }, [], false)).toBe(
      "deleting",
    );
  });

  it("stores one of two once answers in a row", async () => {
    const store = await database();

    const first = await appended(
      appendAnswer(store, answer(crypto.randomUUID(), "once"), [], true),
    );

    const second = await appendAnswer(store, answer(crypto.randomUUID(), "no"), [grant], true);

    expect(second).toEqual({ row: first.row, extra: [] });
    expect((await readRows(store, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2]);
  });

  it("returns the stored rows for a known id before the once rule", async () => {
    const store = await database();
    const id = crypto.randomUUID();
    const stored = await appendAnswer(store, answer(id, "always"), [grant], true);

    const replayed = await appendAnswer(store, answer(id, "always"), [grant], true);

    expect(replayed).toEqual(stored);
    expect((await readRows(store, ann, 0)).map(({ seq }) => seq)).toEqual([1, 2, 3]);
  });

  it("stores a later answer without once", async () => {
    const store = await database();

    await appendAnswer(store, answer(crypto.randomUUID(), "once"), [], true);
    const id = crypto.randomUUID();

    const { row } = await appended(appendAnswer(store, answer(id, "no"), [], false));

    expect(row).toMatchObject({ id, seq: 3 });
  });

  it("stores no person answer and says deleting while the person is marked deleting", async () => {
    const store = await database();

    await markDeleting(store, ann);

    expect(await appendAnswer(store, answer(crypto.randomUUID(), "always"), [grant], true)).toBe(
      "deleting",
    );
    expect((await readRows(store, ann, 0)).map(({ id }) => id)).toEqual([question]);
  });

  it("still stores a lapse answer while the person is marked deleting", async () => {
    const store = await database();

    await markDeleting(store, ann);

    const { row } = await appended(appendAnswer(store, answer(lapse, null, "lapse"), [], true));

    expect(row).toMatchObject({ id: lapse, seq: 2 });
  });
});
