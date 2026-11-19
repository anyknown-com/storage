import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { readRows } from "../../thread/read-rows";
import { columns, type MemoryChange, type StoredMemory } from "../memory";
import { applyMemory } from "./apply-memory";
import { ann, bus, busBoth, database, goal, note, prompt, run, script } from "./fixture";

const added = "00000000-0000-0000-0000-0000000000a1";
const replaced = "00000000-0000-0000-0000-0000000000a2";
const again = "00000000-0000-0000-0000-0000000000a3";

const add: MemoryChange = {
  action: "add",
  personId: ann,
  by: "ai",
  memory: note(bus),
  files: [
    { fileId: prompt, kind: "reference" },
    { fileId: script, kind: "program" },
  ],
};

const replace: MemoryChange = {
  action: "replace",
  personId: ann,
  by: "ai",
  replaces: bus,
  memory: note(busBoth, { title: "306 和 307 都看" }),
};

function memories(query: Query): Promise<StoredMemory[]> {
  return query<StoredMemory>(`select ${columns} from memory where person_id = $1 order by seq`, [
    ann,
  ]);
}

function files(query: Query) {
  return query<{ memoryId: string; fileId: string; kind: string }>(
    `select memory_id as "memoryId", file_id as "fileId", kind from memory_file
     order by memory_id, file_id`,
  );
}

describe("applyMemory", () => {
  it("adds the memory, its files and its row in one statement", async () => {
    const query = await database();

    const written = await applyMemory(query, add, { id: added, runId: run, model: "fake" });

    expect(written?.memory).toMatchObject({
      id: bus,
      scopeId: goal,
      read: "match",
      state: "live",
      links: [],
      seq: 3,
      fromSeq: 1,
    });
    expect(written?.row).toMatchObject({
      id: added,
      seq: 3,
      kind: "memory",
      itemId: goal,
      runId: run,
      model: "fake",
      body: {
        action: "add",
        memoryId: bus,
        title: "只看 307",
        when: "報公車時",
        scope: { id: goal, title: "日常" },
        read: "match",
        by: "ai",
        source: "ai",
      },
    });
    expect(await memories(query)).toEqual([written?.memory]);
    expect((await readRows(query, ann, 2)).map(({ id }) => id)).toEqual([added]);
    expect(await files(query)).toEqual([
      { memoryId: bus, fileId: prompt, kind: "reference" },
      { memoryId: bus, fileId: script, kind: "program" },
    ]);
  });

  it("stores no memory when the row insert fails", async () => {
    const query = await database();

    await query("alter table thread add constraint no_memory check (kind <> 'memory')");

    await expect(applyMemory(query, add, { id: added })).rejects.toThrow(/no_memory/);
    expect(await memories(query)).toEqual([]);
    expect(await files(query)).toEqual([]);
  });

  it("refuses read always without always_seq by the check", async () => {
    const query = await database();
    const always = { ...add, memory: note(bus, { read: "always", source: "person" }) };

    await expect(applyMemory(query, always, { id: added })).rejects.toThrow(
      /memory_always_has_seq/,
    );
    expect(await memories(query)).toEqual([]);

    const granted = { ...add, memory: note(bus, { read: "always", alwaysSeq: 1, alwaysRev: 1 }) };

    expect((await applyMemory(query, granted, { id: added }))?.memory.alwaysSeq).toBe(1);
  });

  it("replaces a memory: the old one replaced, the new one with its files and links", async () => {
    const query = await database();

    await applyMemory(query, add, { id: added });
    await query(
      `update memory set links = '[{"url":"https://github.com/a/b/blob/main/x.ts"}]' where id = $1`,
      [bus],
    );

    const written = await applyMemory(query, replace, { id: replaced, runId: run });

    expect(written?.memory).toMatchObject({
      id: busBoth,
      title: "306 和 307 都看",
      state: "live",
      replaces: bus,
      links: [{ url: "https://github.com/a/b/blob/main/x.ts" }],
      seq: 4,
    });
    expect(written?.row.body).toMatchObject({
      action: "replace",
      memoryId: busBoth,
      replaces: { id: bus, title: "只看 307" },
    });
    expect(
      (await memories(query)).map(({ id, state, replacedBy, seq }) => [id, state, replacedBy, seq]),
    ).toEqual([
      [bus, "replaced", busBoth, 4],
      [busBoth, "live", null, 4],
    ]);
    expect((await files(query)).filter(({ memoryId }) => memoryId === busBoth)).toEqual([
      { memoryId: busBoth, fileId: prompt, kind: "reference" },
      { memoryId: busBoth, fileId: script, kind: "program" },
    ]);
  });

  it("does not carry an always grant over to the new memory", async () => {
    const query = await database();
    const always = { ...add, memory: note(bus, { read: "always", alwaysSeq: 1, alwaysRev: 1 }) };

    await applyMemory(query, always, { id: added });

    const ungranted = { ...replace, memory: note(busBoth, { read: "always" }) };

    await expect(applyMemory(query, ungranted, { id: replaced })).rejects.toThrow(
      /memory_always_has_seq/,
    );
    expect((await memories(query)).map(({ id, state }) => [id, state])).toEqual([[bus, "live"]]);
  });

  it("refuses to replace a memory that is not live", async () => {
    const query = await database();

    await applyMemory(query, add, { id: added });
    await applyMemory(query, replace, { id: replaced });

    const twice = { ...replace, memory: note(crypto.randomUUID()) };

    expect(await applyMemory(query, twice, { id: crypto.randomUUID() })).toBeNull();
    expect(await memories(query)).toHaveLength(2);
  });

  it("writes only a row for again", async () => {
    const query = await database();
    const first = await applyMemory(query, add, { id: added });
    const change: MemoryChange = { action: "again", personId: ann, by: "ai", memoryId: bus };

    const written = await applyMemory(query, change, { id: again, runId: run });

    expect(written?.memory).toEqual(first?.memory);
    expect(written?.row).toMatchObject({
      seq: 4,
      itemId: goal,
      body: { action: "again", memoryId: bus, title: "只看 307" },
    });
    expect(await memories(query)).toEqual([first?.memory]);
  });

  it("changes nothing for a replayed row id", async () => {
    const query = await database();
    const first = await applyMemory(query, add, { id: added });
    const swapped = { ...add, memory: note(crypto.randomUUID()), files: [] };

    expect(await applyMemory(query, swapped, { id: added })).toEqual(first);

    const second = await applyMemory(query, replace, { id: replaced });

    expect(await applyMemory(query, replace, { id: replaced })).toEqual(second);
    expect(await memories(query)).toHaveLength(2);
    expect((await readRows(query, ann, 2)).map(({ id }) => id)).toEqual([added, replaced]);
    expect(await files(query)).toHaveLength(4);
  });

  it("changes nothing for a memory or file that waits to be purged", async () => {
    const query = await database();

    await applyMemory(query, { ...add, files: [] }, { id: added });
    await query("update file set purge_pending = true where id = $1", [script]);

    const attach = { action: "attach" as const, personId: ann, by: "ai" as const, memoryId: bus };

    expect(
      await applyMemory(
        query,
        { ...attach, file: { fileId: script, kind: "program" } },
        { id: again },
      ),
    ).toBeNull();

    await query("update memory set purge_pending = true where id = $1", [bus]);

    const edit = { personId: ann, by: "person" as const, memoryId: bus };

    expect(await applyMemory(query, replace, { id: replaced })).toBeNull();
    expect(await applyMemory(query, { ...edit, action: "delete" }, { id: again })).toBeNull();
    expect((await readRows(query, ann, 2)).map(({ id }) => id)).toEqual([added]);
  });
});
