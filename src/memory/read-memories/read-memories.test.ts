import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { readRows } from "../../thread/read-rows";
import { applyMemory } from "../apply-memory/apply-memory";
import { ann, bob, bus, busBoth, database, goal, note, prompt } from "../apply-memory/fixture";
import { readMemories } from "./read-memories";

const link = {
  url: "https://github.com/a/b/blob/main/src/loop/dispatch.ts",
  raw: "https://raw.githubusercontent.com/a/b/main/src/loop/dispatch.ts",
  name: "dispatch.ts",
  hash: "aaaa",
};

async function stored(): Promise<Query> {
  const query = await database();

  await applyMemory(
    query,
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
    query,
    { action: "attach", personId: ann, by: "person", memoryId: bus, link },
    { id: crypto.randomUUID() },
  );

  return query;
}

async function used(query: Query, personId: string, kind: "response" | "result", opened: string[]) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1),
       gen_random_uuid(), $2, $3::jsonb)`,
    [personId, kind, JSON.stringify({ text: "", read: { opened } })],
  );
}

describe("readMemories", () => {
  it("counts the response and result rows that opened the memory and dates the newest", async () => {
    const query = await stored();

    await used(query, ann, "response", [bus]);
    await used(query, ann, "response", [busBoth, bus]);
    await used(query, ann, "result", [bus]);
    await used(query, ann, "response", [busBoth]);
    await used(query, bob, "response", [bus]);

    const rows = await readRows(query, ann, 0);
    const [memory] = await readMemories(query, ann);

    expect(memory).toMatchObject({ id: bus, uses: 3, usedAt: rows.at(-2)?.createdAt });
  });

  it("gives no uses and no date to a memory no run opened", async () => {
    const query = await stored();

    await used(query, bob, "response", [bus]);

    expect(await readMemories(query, ann)).toMatchObject([{ uses: 0, usedAt: null }]);
  });

  it("cuts the body at 300 and returns the scope, the file ref and the link", async () => {
    const query = await stored();

    const [memory] = await readMemories(query, ann);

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
    const query = await stored();

    await applyMemory(
      query,
      { action: "delete", personId: ann, by: "person", memoryId: bus },
      { id: crypto.randomUUID() },
    );

    expect(await readMemories(query, ann)).toEqual([]);
    expect(await readMemories(query, bob)).toEqual([]);
  });

  it("leaves out an attached file whose purge is pending", async () => {
    const query = await stored();

    await query("update file set purge_pending = true where id = $1", [prompt]);

    const [memory] = await readMemories(query, ann);

    expect(memory.attachments.map(({ kind }) => kind)).toEqual(["link"]);
  });

  it("counts uses through the thread_memory_opened index", async () => {
    const query = await stored();
    const statements: string[] = [];

    await query(
      `insert into thread (person_id, seq, id, kind, body)
       select $1, 10 + n, gen_random_uuid(), 'response', jsonb_build_object('text', '',
         'read', jsonb_build_object('opened', jsonb_build_array(gen_random_uuid()::text)))
       from generate_series(1, 5000) as n`,
      [ann],
    );
    await query("analyze thread");
    await readMemories(<Row>(statement: string, params?: unknown[]) => {
      statements.push(statement);

      return query<Row>(statement, params);
    }, ann);

    const plan = await query<{ "QUERY PLAN": string }>(`explain ${statements[0]}`, [ann]);

    expect(plan.map((line) => line["QUERY PLAN"]).join("\n")).toContain("thread_memory_opened");
  });
});
