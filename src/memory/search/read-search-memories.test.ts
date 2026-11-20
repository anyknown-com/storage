import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { sealBody } from "../../thread/seal-body";
import { applyMemory } from "../apply-memory/apply-memory";
import { ann, bob, bus, busBoth, database, note, prompt } from "../apply-memory/fixture";
import type { MemoryEdit } from "../apply-memory/memory-edit";
import type { MemoryChange } from "../memory";
import { readSearchMemories } from "./read-search-memories";

const other = "00000000-0000-0000-0000-0000000000d3";

const free = "00000000-0000-0000-0000-0000000000d4";

async function applied(store: Store, change: MemoryChange | MemoryEdit) {
  await applyMemory(store, change, { id: crypto.randomUUID() });
}

async function used(store: Store, personId: string, kind: "response" | "input", opened: string[]) {
  const body = await sealBody(store, personId, kind, { text: "", read: { opened } });

  await store.query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1),
       gen_random_uuid(), $2, $3::jsonb)`,
    [personId, kind, JSON.stringify(body)],
  );
}

const seedMemories = `with rows as (
    insert into thread (person_id, seq, id, kind, body)
    select $1, (select max(seq) from thread where person_id = $1) + g, gen_random_uuid(), 'memory', '{}'
    from generate_series(1, 200) as g
    returning seq
  )
  insert into memory (person_id, id, read, title, "when", body, source, scope_by, read_by, state, seq)
  select $1, gen_random_uuid(), 'search', $2, $3, $2, 'ai', 'ai', 'ai', 'live', seq from rows`;

const seedUses = `with ids as (select array_agg(id::text) as ids from memory where person_id = $1)
  insert into thread (person_id, seq, id, kind, body)
  select $1, (select max(seq) from thread where person_id = $1) + g, gen_random_uuid(), 'response',
    jsonb_build_object('read', jsonb_build_object('opened', jsonb_build_array(ids[1 + g % 200])))
  from ids, generate_series(1, 20000) as g`;

describe("readSearchMemories", () => {
  it("opens the live memories of the person changed after the seq, with the whole body", async () => {
    const store = await database();

    await applied(store, {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(bus, { body: "看".repeat(301) }),
      files: [{ fileId: prompt, kind: "reference" }],
    });
    await applied(store, {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(busBoth, { title: "306 和 307" }),
      files: [],
    });

    const all = await readSearchMemories(store, ann, 0);
    const [, first] = all.memories;

    expect(all.gone).toEqual([]);
    expect(all.memories.map(({ id }) => id)).toEqual([busBoth, bus]);
    expect(first).toMatchObject({
      title: "只看 307",
      when: "報公車時",
      body: "看".repeat(301),
      bodyCut: false,
      scope: { title: "日常" },
      attachments: [{ file: { name: "prompt-template.md" } }],
    });
    expect((await readSearchMemories(store, ann, first.rev)).memories).toMatchObject([
      { id: busBoth },
    ]);
    expect(await readSearchMemories(store, bob, 0)).toEqual({ memories: [], gone: [] });
  });

  it("names a replaced, a deleted and a purge-pending memory gone and does not return them", async () => {
    const store = await database();

    for (const id of [bus, busBoth, other])
      await applied(store, { action: "add", personId: ann, by: "ai", memory: note(id), files: [] });
    await applied(store, { action: "delete", personId: ann, by: "person", memoryId: busBoth });
    await applied(store, {
      action: "replace",
      personId: ann,
      by: "ai",
      replaces: bus,
      memory: note(free, { title: "306 和 307 都看" }),
    });
    await store.query("update memory set purge_pending = true where id = $1", [other]);

    const found = await readSearchMemories(store, ann, 0);

    expect(found.memories.map(({ id }) => id)).toEqual([free]);
    expect(found.gone.toSorted()).toEqual([bus, busBoth, other]);
    expect((await readSearchMemories(store, ann, found.memories[0].rev)).gone).toEqual([other]);
  });

  it("counts the response and result rows that opened each memory once and dates the newest", async () => {
    const store = await database();

    for (const id of [bus, busBoth])
      await applied(store, { action: "add", personId: ann, by: "ai", memory: note(id), files: [] });
    await used(store, ann, "response", [bus, bus]);
    await used(store, ann, "response", [busBoth, bus]);
    await used(store, ann, "input", [bus]);
    await used(store, bob, "response", [bus]);

    const rows = await readRows(store, ann, 0);
    const { memories } = await readSearchMemories(store, ann, 0);

    expect(memories).toMatchObject([
      { id: busBoth, uses: 1, usedAt: rows.at(-2)?.createdAt },
      { id: bus, uses: 2, usedAt: rows.at(-2)?.createdAt },
    ]);
  });

  it("reads 200 memories over 20,000 thread rows with two statements", async () => {
    const store = await database();
    const sealed = await store.vault.seal(ann, "通勤路線");
    const statements: string[] = [];

    const query: Query = (statement, params) => {
      statements.push(statement);

      return store.query(statement, params);
    };

    await store.query(seedMemories, [ann, sealed, await store.vault.seal(ann, null)]);
    await store.query(seedUses, [ann]);

    const { memories } = await readSearchMemories({ ...store, query }, ann, 0);

    expect(statements).toHaveLength(2);
    expect(memories.map(({ uses }) => uses)).toEqual(Array(200).fill(100));
  });
});
