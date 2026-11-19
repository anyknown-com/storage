import { describe, expect, it } from "vitest";
import { createPurgeJob } from "../../purge/job/create-purge-job";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { sealBody } from "../../thread/seal-body";
import { applyMemory } from "../apply-memory/apply-memory";
import { ann, bob, bus, busBoth, database, goal, note } from "../apply-memory/fixture";
import { readMemories } from "../read-memories/read-memories";
import { readMemory } from "./read-memory";

const third = "00000000-0000-0000-0000-0000000000d3";

async function stored(): Promise<Store> {
  const store = await database();

  await applyMemory(
    store,
    {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(bus, { body: "看".repeat(301) }),
      files: [],
    },
    { id: crypto.randomUUID() },
  );

  return store;
}

async function replace(store: Store, replaces: string, id: string, title: string) {
  await applyMemory(
    store,
    { action: "replace", personId: ann, by: "ai", replaces, memory: note(id, { title }) },
    { id: crypto.randomUUID() },
  );
}

async function used(
  store: Store,
  personId: string,
  kind: "response" | "result",
  body: object,
  itemId: string | null = null,
) {
  const sealed = await sealBody(store, personId, kind, { read: { opened: [bus] }, ...body });

  await store.query(
    `insert into thread (person_id, seq, id, kind, item_id, model, body)
     values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1),
       gen_random_uuid(), $2, $3, 'claude-opus-5-5', $4::jsonb)`,
    [personId, kind, itemId, JSON.stringify(sealed)],
  );
}

describe("readMemory", () => {
  it("returns a deleted memory with its full body and the row it came from", async () => {
    const store = await stored();

    await applyMemory(
      store,
      { action: "delete", personId: ann, by: "person", memoryId: bus },
      { id: crypto.randomUUID() },
    );

    const [input] = await readRows(store, ann, 0);
    const detail = await readMemory(store, ann, bus);

    expect(detail?.memory).toMatchObject({
      id: bus,
      state: "deleted",
      body: "看".repeat(301),
      bodyCut: false,
    });
    expect(detail?.from).toEqual(input);
  });

  it("returns the replaces chain, newest first", async () => {
    const store = await stored();

    await replace(store, bus, busBoth, "306 和 307 都看");
    await replace(store, busBoth, third, "只看 306");

    const detail = await readMemory(store, ann, third);

    expect(detail?.memory).toMatchObject({ id: third, replaces: busBoth, state: "live" });
    expect(detail?.chain.map(({ id, state, replacedBy }) => [id, state, replacedBy])).toEqual([
      [busBoth, "replaced", third],
      [bus, "replaced", busBoth],
    ]);
    expect((await readMemory(store, ann, bus))?.chain).toEqual([]);
  });

  it("lists the newest 20 uses with the item title or the input text, and counts them all", async () => {
    const store = await stored();

    await used(store, ann, "result", { text: "查好了" }, goal);
    for (let n = 0; n < 20; n++) await used(store, ann, "response", { text: "", upTo: 1 });
    await used(store, bob, "response", { text: "" });

    const detail = await readMemory(store, ann, bus);
    const rows = await readRows(store, ann, 0);

    expect(detail?.memory.uses).toBe(21);
    expect(detail?.usedBy).toHaveLength(20);
    expect(detail?.usedBy[0]).toEqual({
      seq: rows.at(-1)?.seq,
      itemTitle: null,
      text: "以後公車都看 307 就好",
      model: "claude-opus-5-5",
      at: rows.at(-1)?.createdAt,
    });
    expect(detail?.usedBy.map(({ itemTitle }) => itemTitle)).not.toContain("日常");

    await used(store, ann, "result", { text: "查好了" }, goal);

    expect((await readMemory(store, ann, bus))?.usedBy[0]).toMatchObject({
      itemTitle: "日常",
      text: "查好了",
    });
  });

  it("returns null for a memory of another person", async () => {
    const store = await stored();

    expect(await readMemory(store, bob, bus)).toBeNull();
  });

  it("reads every version of a memory as gone once its purge is pending", async () => {
    const store = await stored();

    await replace(store, bus, busBoth, "306 和 307 都看");
    await createPurgeJob(store.query, {
      personId: ann,
      id: crypto.randomUUID(),
      what: "memory",
      target: bus,
      inventory: { keys: [], prefixes: [], appIds: [], workspaceScopes: [], authUserIds: [] },
    });

    expect(await readMemory(store, ann, bus)).toBeNull();
    expect(await readMemory(store, ann, busBoth)).toBeNull();
    expect(await readMemories(store, ann)).toEqual([]);
  });
});
