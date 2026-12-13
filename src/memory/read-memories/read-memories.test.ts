import { describe, expect, it } from "vitest";
import { newFile } from "../../file/fixture";
import { markLost } from "../../file/mark-lost";
import { readFileReason } from "../../file/read-file-reason";
import { readLostIds } from "../../file/read-lost-ids";
import type { Query } from "../../query";
import type { Store } from "../../store";
import { sealBody } from "../../thread/seal-body";
import { readRows } from "../../thread/read-rows";
import { applyMemory } from "../apply-memory/apply-memory";
import { ann, bob, bus, busBoth, database, goal, note, prompt } from "../apply-memory/fixture";
import { readMemory } from "../read-memory/read-memory";
import { readCitedMemories, readMemories } from "./read-memories";

const link = {
  url: "https://github.com/a/b/blob/main/src/loop/dispatch.ts",
  raw: "https://raw.githubusercontent.com/a/b/main/src/loop/dispatch.ts",
  name: "dispatch.ts",
  hash: "aaaa",
};

async function stored(): Promise<Store> {
  const store = await database();

  await applyMemory(
    store,
    {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(bus, { body: "看".repeat(301) }),
      files: [{ fileId: prompt, kind: "reference" }],
    },
    { id: crypto.randomUUID() },
  );
  await applyMemory(
    store,
    { action: "attach", personId: ann, by: "person", memoryId: bus, link },
    { id: crypto.randomUUID() },
  );

  return store;
}

async function used(store: Store, personId: string, kind: "response" | "result", opened: string[]) {
  const body = await sealBody(store, personId, kind, { text: "", read: { opened } });

  await store.query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1),
       gen_random_uuid(), $2, $3::jsonb)`,
    [personId, kind, JSON.stringify(body)],
  );
}

describe("readMemories", () => {
  it("counts the response and result rows that opened the memory and dates the newest", async () => {
    const store = await stored();

    await used(store, ann, "response", [bus]);
    await used(store, ann, "response", [busBoth, bus]);
    await used(store, ann, "result", [bus]);
    await used(store, ann, "response", [busBoth]);
    await used(store, bob, "response", [bus]);

    const rows = await readRows(store, ann, 0);
    const [memory] = await readMemories(store, ann);

    expect(memory).toMatchObject({ id: bus, uses: 3, usedAt: rows.at(-2)?.createdAt });
  });

  it("gives no uses and no date to a memory no run opened", async () => {
    const store = await stored();

    await used(store, bob, "response", [bus]);

    expect(await readMemories(store, ann)).toMatchObject([{ uses: 0, usedAt: null }]);
  });

  it("cuts the body at 300 and returns the scope, the file ref and the link", async () => {
    const store = await stored();

    const [memory] = await readMemories(store, ann);

    expect(memory).toMatchObject({
      scope: { id: goal, title: "日常" },
      body: "看".repeat(300),
      bodyCut: true,
      state: "live",
      rev: 4,
      fromSeq: 1,
    });
    expect(memory.attachments).toEqual([
      {
        kind: "reference",
        file: {
          id: prompt,
          name: "prompt-template.md",
          mediaType: "image/heic",
          size: 3_100_000,
          width: 4032,
          height: 3024,
        },
        addedAt: expect.any(Date),
      },
      {
        kind: "link",
        url: link.url,
        name: link.name,
        addedAt: expect.any(Date),
        changedAt: null,
        state: "ok",
      },
    ]);
  });

  it("returns only live memories", async () => {
    const store = await stored();

    await applyMemory(
      store,
      { action: "delete", personId: ann, by: "person", memoryId: bus },
      { id: crypto.randomUUID() },
    );

    expect(await readMemories(store, ann)).toEqual([]);
    expect(await readMemories(store, bob)).toEqual([]);
  });

  it("lists a memory not to cite with its category, and leaves it out of the cited memories", async () => {
    const store = await stored();

    await applyMemory(
      store,
      {
        action: "add",
        personId: ann,
        by: "person",
        memory: note(busBoth, { source: "person", category: "habit" }),
        files: [],
      },
      { id: crypto.randomUUID() },
    );

    expect(await readCitedMemories(store, ann)).toMatchObject([
      { id: busBoth, cite: true, category: "habit" },
      { id: bus, cite: true, category: null },
    ]);

    await applyMemory(
      store,
      { action: "set", personId: ann, by: "person", memoryId: bus, cite: false },
      { id: crypto.randomUUID() },
    );

    expect(await readMemories(store, ann)).toMatchObject([
      { id: busBoth, cite: true },
      { id: bus, cite: false, category: null },
    ]);
    expect((await readCitedMemories(store, ann)).map(({ id }) => id)).toEqual([busBoth]);
  });

  it("reads a SQL null when of a search memory as null", async () => {
    const store = await stored();

    await store.query(`update memory set read = 'search', "when" = null where id = $1`, [bus]);

    expect(await readMemories(store, ann)).toMatchObject([{ id: bus, read: "search", when: null }]);
  });

  it("leaves out an attached file whose purge is pending", async () => {
    const store = await stored();

    await store.query("update file set purge_pending = true where id = $1", [prompt]);

    const [memory] = await readMemories(store, ann);

    expect(memory.attachments.map(({ kind }) => kind)).toEqual(["link"]);
  });

  it("reports a lost memory-only attachment by id, never by name, until repaired", async () => {
    const store = await stored();
    const { query } = store;

    expect(
      await query("select input_seq from file where person_id = $1 and id = $2", [ann, prompt]),
    ).toEqual([{ input_seq: null }]);
    await markLost(query, ann, prompt, newFile(prompt).key);

    expect(await readLostIds(query, ann)).toEqual([prompt]);
    expect(await readFileReason(query, ann, prompt)).toBe("lost");
    expect(await readLostIds(query, bob)).toEqual([]);
    expect(await readFileReason(query, bob, prompt)).toBe("no-access");

    const [listed] = await readMemories(store, ann);
    const [cited] = await readCitedMemories(store, ann);
    const detail = await readMemory(store, ann, bus);

    for (const memory of [listed, cited, detail?.memory])
      expect(memory?.attachments.map(({ kind }) => kind)).toEqual(["link"]);

    await query("update file set lost_at = null where person_id = $1 and id = $2", [ann, prompt]);
    expect(await readLostIds(query, ann)).toEqual([]);
    expect((await readMemories(store, ann))[0].attachments).toContainEqual(
      expect.objectContaining({
        file: expect.objectContaining({ id: prompt, name: "prompt-template.md" }),
      }),
    );
  });

  it("counts uses through the thread_memory_opened index", async () => {
    const store = await stored();
    const statements: string[] = [];

    await store.query(
      `insert into thread (person_id, seq, id, kind, body)
       select $1, 10 + n, gen_random_uuid(), 'response', jsonb_build_object(
         'read', jsonb_build_object('opened', jsonb_build_array(gen_random_uuid()::text)))
       from generate_series(1, 5000) as n`,
      [ann],
    );
    await store.query("analyze thread");

    const traced: Query = <Row>(statement: string, params?: unknown[]) => {
      statements.push(statement);

      return store.query<Row>(statement, params);
    };

    await readMemories({ ...store, query: traced }, ann);

    const plan = await store.query<{ "QUERY PLAN": string }>(`explain ${statements[0]}`, [ann]);

    expect(plan.map((line) => line["QUERY PLAN"]).join("\n")).toContain("thread_memory_opened");
  });
});
