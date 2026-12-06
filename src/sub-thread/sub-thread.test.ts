import { describe, expect, it } from "vitest";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { appendRow } from "../thread/append-row";
import { readBefore } from "../thread/read-before";
import { readLatest } from "../thread/read-latest";
import { readRows } from "../thread/read-rows";
import { rowsAfterExceed } from "../thread/rows-after-exceed";
import { createSubThread } from "./create-sub-thread";
import { ann, bob, database, research, researchRow } from "./fixture";
import { readSubThread } from "./read-sub-thread";
import { readSubThreadRows } from "./read-sub-thread-rows";
import { readSubThreads } from "./read-sub-threads";
import { updateSubThread } from "./update-sub-thread";

const item = "00000000-0000-0000-0000-0000000000b1";

const say = (store: Store, text: string, subThreadId?: string) =>
  appendRow(store, {
    personId: ann,
    id: crypto.randomUUID(),
    kind: "response",
    subThreadId,
    body: { text },
  });

const textsOf = (rows: { body: unknown }[]) =>
  rows.map(({ body }) => (body as { text: string }).text);

describe("sub-thread", () => {
  it("creates a sub-thread with a sealed title and lists it for its person only", async () => {
    const store = await database();
    const created = await createSubThread(store, { ...researchRow, parentSeq: 4 });

    const stored = {
      id: research,
      title: "Research trip",
      kind: "chat",
      state: "open",
      parentSeq: 4,
      signalId: null,
      tabGroupId: null,
      model: null,
      lastSeq: 0,
      revision: expect.any(String),
      createdAt: expect.any(Date),
      updatedAt: expect.any(Date),
      archivedAt: null,
    };

    expect(created).toEqual(stored);
    expect(await readSubThread(store, ann, research)).toEqual(stored);
    expect(await readSubThreads(store, ann)).toEqual([stored]);
    expect(await readSubThreads(store, bob)).toEqual([]);
    await expectSealed(store.query, "sub_thread");
  });

  it("renames, binds a tab group, sets a model and archives", async () => {
    const store = await database();
    const { revision } = await createSubThread(store, researchRow);

    const renamed = await updateSubThread(store, ann, research, {
      title: "Trip plan",
      tabGroupId: "group-1",
      model: { provider: "anthropic" },
    });

    expect(renamed).toMatchObject({
      title: "Trip plan",
      tabGroupId: "group-1",
      model: { provider: "anthropic" },
    });
    expect(renamed?.revision).not.toBe(revision);

    const archived = await updateSubThread(store, ann, research, {
      state: "archived",
      tabGroupId: null,
    });

    expect(archived).toMatchObject({
      title: "Trip plan",
      state: "archived",
      tabGroupId: null,
      model: { provider: "anthropic" },
      archivedAt: expect.any(Date),
    });
    expect(await readSubThreads(store, ann, "open")).toEqual([]);
    expect(await readSubThreads(store, ann, "archived")).toHaveLength(1);
    expect(await updateSubThread(store, ann, research, { state: "open" })).toMatchObject({
      archivedAt: null,
    });
    expect(await updateSubThread(store, bob, research, { title: "Mine" })).toBeNull();
    await expectSealed(store.query, "sub_thread");
  });

  it("keeps sub-thread rows out of the main thread readers", async () => {
    const store = await database();

    await createSubThread(store, researchRow);
    await say(store, "main one");
    await say(store, "sub one", research);
    await say(store, "main two");
    await say(store, "sub two", research);

    expect(textsOf(await readLatest(store, ann, 10))).toEqual(["main one", "main two"]);
    expect(textsOf(await readBefore(store, ann, 5, 10))).toEqual(["main one", "main two"]);
    expect(textsOf(await readRows(store, ann, 0))).toEqual(["main one", "main two"]);
    expect(await rowsAfterExceed(store, ann, 0, 2)).toBe(false);
    expect(await rowsAfterExceed(store, ann, 0, 1, undefined, research)).toBe(true);
    expect(
      textsOf(await readRows(store, ann, 0, undefined, undefined, undefined, research)),
    ).toEqual(["sub one", "sub two"]);
  });

  it("pages sub-thread rows newest first and moves last_seq", async () => {
    const store = await database();

    await createSubThread(store, researchRow);
    for (const text of ["one", "two", "three"]) await say(store, text, research);
    await say(store, "main");

    const latest = await readSubThreadRows(store, ann, research, 2);

    expect(textsOf(latest)).toEqual(["two", "three"]);
    expect(latest.map(({ subThreadId }) => subThreadId)).toEqual([research, research]);
    expect(textsOf(await readSubThreadRows(store, ann, research, 2, latest[0].seq))).toEqual([
      "one",
    ]);
    expect(await readSubThread(store, ann, research)).toMatchObject({ lastSeq: 3 });
  });

  it("refuses a row with both an item and a sub-thread", async () => {
    const store = await database();

    await createSubThread(store, researchRow);

    await expect(
      appendRow(store, {
        personId: ann,
        id: crypto.randomUUID(),
        kind: "response",
        itemId: item,
        subThreadId: research,
        body: { text: "both" },
      }),
    ).rejects.toThrow("has both an item and a sub-thread");
  });

  it("seals the text of a sub-thread summary and a sub-agent result", async () => {
    const store = await database();

    await createSubThread(store, researchRow);
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "sub-thread-summary",
      body: { subThreadId: research, closed: true, text: "We picked Kyoto." },
    });
    await appendRow(store, {
      personId: ann,
      id: crypto.randomUUID(),
      kind: "sub-agent-result",
      body: { subAgentRunId: research, status: "done", text: "Three hotels." },
    });

    expect((await readLatest(store, ann, 2)).map(({ body }) => body)).toEqual([
      { subThreadId: research, closed: true, text: "We picked Kyoto." },
      { subAgentRunId: research, status: "done", text: "Three hotels." },
    ]);
    await expectSealed(store.query, "thread");
  });
});
