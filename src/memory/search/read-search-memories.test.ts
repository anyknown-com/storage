import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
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
});
