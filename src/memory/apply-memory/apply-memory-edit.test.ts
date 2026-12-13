import { describe, expect, it } from "vitest";
import { newFile } from "../../file/fixture";
import { markLost } from "../../file/mark-lost";
import type { Query } from "../../query";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { columns, type MemoryWho, type StoredMemory } from "../memory";
import { openMemory } from "../seal-memory";
import { applyMemory } from "./apply-memory";
import { ann, bus, database, foreign, goal, note, prompt, restart, run, script } from "./fixture";
import type { MemoryEdit } from "./memory-edit";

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
      memory: note(bus),
      files: [{ fileId: prompt, kind: "reference" }],
    },
    { id: crypto.randomUUID() },
  );

  return store;
}

type Edit<E = MemoryEdit> = E extends unknown ? Omit<E, "personId" | "by" | "memoryId"> : never;

function edit(change: Edit, by: MemoryWho = "person"): MemoryEdit {
  return { personId: ann, by, memoryId: bus, ...change };
}

async function memory(store: Store): Promise<StoredMemory> {
  const [found] = await store.query<StoredMemory>(
    `select ${columns} from memory where person_id = $1 and id = $2`,
    [ann, bus],
  );

  return openMemory(store, ann, found);
}

function files(query: Query) {
  return query<{ fileId: string; kind: string }>(
    `select file_id as "fileId", kind from memory_file where memory_id = $1 order by file_id`,
    [bus],
  );
}

async function unchanged(store: Store, change: MemoryEdit) {
  const before = await memory(store);
  const rows = await readRows(store, ann, 0);

  const written = await applyMemory(store, change, { id: crypto.randomUUID() });

  expect(await memory(store)).toEqual(before);
  expect(await readRows(store, ann, 0)).toEqual(rows);

  return written;
}

describe("applyMemory edits", () => {
  it("sets scope and read with who set them", async () => {
    const store = await stored();
    const id = crypto.randomUUID();

    const written = await applyMemory(
      store,
      edit({ action: "set", rev: 3, scope: restart, read: "search" }),
      { id },
    );

    expect(written?.memory).toMatchObject({
      scopeId: restart,
      read: "search",
      scopeBy: "person",
      readBy: "person",
      agreed: false,
      alwaysSeq: null,
      seq: 4,
    });
    expect(written?.row).toMatchObject({
      id,
      seq: 4,
      itemId: restart,
      body: {
        action: "set",
        scope: { id: restart, title: "anyknown 重來" },
        read: "search",
        by: "person",
        fields: ["scope", "read"],
      },
    });
    expect(await memory(store)).toEqual(written?.memory);
  });

  it("moves a memory to no scope and names only the field it changed", async () => {
    const store = await stored();

    const written = await applyMemory(store, edit({ action: "set", scope: null }, "ai"), {
      id: crypto.randomUUID(),
      runId: run,
    });

    expect(written?.memory).toMatchObject({ scopeId: null, scopeBy: "ai", read: "match" });
    expect(written?.row).toMatchObject({
      itemId: null,
      runId: run,
      body: { scope: null, fields: ["scope"] },
    });
  });

  it("sets cite and category and names only the fields it changed", async () => {
    const store = await stored();

    const off = await applyMemory(store, edit({ action: "set", rev: 3, cite: false }), {
      id: crypto.randomUUID(),
    });

    expect(off?.memory).toMatchObject({ cite: false, category: null, read: "match", seq: 4 });
    expect(off?.row.body).toMatchObject({ action: "set", fields: ["cite"] });

    const filed = await applyMemory(
      store,
      edit({ action: "set", rev: 4, cite: true, category: "work-rule" }),
      { id: crypto.randomUUID() },
    );

    expect(filed?.memory).toMatchObject({ cite: true, category: "work-rule", seq: 5 });
    expect(filed?.row.body).toMatchObject({ fields: ["cite", "category"] });

    const cleared = await applyMemory(store, edit({ action: "set", rev: 5, category: null }), {
      id: crypto.randomUUID(),
    });

    expect(cleared?.memory).toMatchObject({ cite: true, category: null });
    expect(cleared?.row.body).toMatchObject({ fields: ["category"] });
    expect(await memory(store)).toEqual(cleared?.memory);
  });

  it("grants always to a person set with its own row and the revision it saw", async () => {
    const store = await stored();

    const written = await applyMemory(store, edit({ action: "set", rev: 3, read: "always" }), {
      id: crypto.randomUUID(),
    });

    expect(written?.memory).toMatchObject({
      read: "always",
      agreed: true,
      alwaysSeq: 4,
      alwaysRev: 3,
      scopeId: goal,
      scopeBy: "ai",
    });
    expect(written?.row.body).toMatchObject({ agreed: true, fields: ["read"] });

    const back = await applyMemory(store, edit({ action: "set", rev: 4, read: "match" }), {
      id: crypto.randomUUID(),
    });

    expect(back?.memory).toMatchObject({ read: "match", agreed: false, alwaysSeq: null });
  });

  it("refuses always set by the ai by the check", async () => {
    const store = await stored();

    await expect(
      applyMemory(store, edit({ action: "set", read: "always" }, "ai"), {
        id: crypto.randomUUID(),
      }),
    ).rejects.toThrow(/memory_always_has_seq/);
    expect(await memory(store)).toMatchObject({ read: "match", seq: 3 });
  });

  it("changes nothing for a stale revision", async () => {
    const store = await stored();

    expect(await unchanged(store, edit({ action: "set", rev: 2, read: "search" }))).toBeNull();
    expect(await unchanged(store, edit({ action: "delete", rev: 2 }))).toBeNull();
  });

  it("deletes and restores a memory", async () => {
    const store = await stored();

    const deleted = await applyMemory(store, edit({ action: "delete", rev: 3 }), {
      id: crypto.randomUUID(),
    });

    expect(deleted?.memory).toMatchObject({ state: "deleted", seq: 4 });
    expect(deleted?.row.body).toMatchObject({ action: "delete", memoryId: bus, by: "person" });

    expect(await unchanged(store, edit({ action: "delete" }))).toBeNull();
    expect(await unchanged(store, edit({ action: "set", read: "search" }))).toBeNull();

    const restored = await applyMemory(store, edit({ action: "restore", rev: 4 }), {
      id: crypto.randomUUID(),
    });

    expect(restored?.memory).toMatchObject({ state: "live", seq: 5 });
    expect(restored?.row).toMatchObject({ seq: 5, itemId: goal, body: { action: "restore" } });
  });

  it("changes nothing for a restore of a live memory", async () => {
    const store = await stored();

    expect(await unchanged(store, edit({ action: "restore" }))).toBeNull();
  });

  it("attaches a file of the person once", async () => {
    const store = await stored();

    const written = await applyMemory(
      store,
      edit({ action: "attach", file: { fileId: script, kind: "program" } }),
      { id: crypto.randomUUID() },
    );

    expect(written?.memory.seq).toBe(4);
    expect(written?.row.body).toMatchObject({
      action: "attach",
      attachment: { kind: "program", name: "check-agents.sh" },
    });
    expect(await files(store.query)).toEqual([
      { fileId: prompt, kind: "reference" },
      { fileId: script, kind: "program" },
    ]);

    expect(
      await unchanged(store, edit({ action: "attach", file: { fileId: script, kind: "program" } })),
    ).toBeNull();
    expect(
      await unchanged(
        store,
        edit({ action: "attach", file: { fileId: foreign, kind: "reference" } }),
      ),
    ).toBeNull();
  });

  it("refuses a lost file without attaching it or writing its name to the thread", async () => {
    const store = await stored();
    const change = edit({ action: "attach", file: { fileId: script, kind: "reference" } });

    expect(await markLost(store.query, ann, script, newFile(script).key)).toBe(true);
    expect(await unchanged(store, change)).toBeNull();
    expect(await files(store.query)).toEqual([{ fileId: prompt, kind: "reference" }]);

    await store.query("update file set lost_at = null where person_id = $1 and id = $2", [
      ann,
      script,
    ]);
    expect(await applyMemory(store, change, { id: crypto.randomUUID() })).toMatchObject({
      memory: { seq: 4 },
      row: { body: { attachment: { kind: "reference", name: "check-agents.sh" } } },
    });
  });

  it("attaches a link once", async () => {
    const store = await stored();

    const written = await applyMemory(store, edit({ action: "attach", link }), {
      id: crypto.randomUUID(),
    });

    expect(written?.memory.links).toEqual([
      { ...link, addedAt: expect.any(String), changedAt: null, state: "ok" },
    ]);
    expect(written?.row.body).toMatchObject({ attachment: { kind: "link", name: "dispatch.ts" } });

    expect(
      await unchanged(store, edit({ action: "attach", link: { ...link, hash: "bbbb" } })),
    ).toBeNull();
  });

  it("detaches a file and a link", async () => {
    const store = await stored();

    await applyMemory(store, edit({ action: "attach", link }), { id: crypto.randomUUID() });

    const file = await applyMemory(store, edit({ action: "detach", target: prompt }), {
      id: crypto.randomUUID(),
    });

    expect(file?.row.body).toMatchObject({
      action: "detach",
      attachment: { kind: "reference", name: "prompt-template.md" },
    });
    expect(await files(store.query)).toEqual([]);

    const gone = await applyMemory(store, edit({ action: "detach", target: link.url }), {
      id: crypto.randomUUID(),
    });

    expect(gone?.memory).toMatchObject({ links: [], seq: 6 });
    expect(gone?.row.body).toMatchObject({ attachment: { kind: "link", name: "dispatch.ts" } });
  });

  it("changes nothing for a detach of an unknown file", async () => {
    const store = await stored();

    expect(await unchanged(store, edit({ action: "detach", target: script }))).toBeNull();
    expect(
      await unchanged(store, edit({ action: "detach", target: "https://github.com/a/b/blob/x" })),
    ).toBeNull();
    expect(await files(store.query)).toEqual([{ fileId: prompt, kind: "reference" }]);
  });

  it("writes changedAt of a changed link once", async () => {
    const store = await stored();

    await applyMemory(store, edit({ action: "attach", link }), { id: crypto.randomUUID() });
    expect(
      await unchanged(store, edit({ action: "link-changed", url: link.url, hash: "aaaa" }, "ai")),
    ).toBeNull();

    const changed = await applyMemory(
      store,
      edit({ action: "link-changed", url: link.url, hash: "bbbb" }, "ai"),
      { id: crypto.randomUUID(), runId: run },
    );

    expect(changed?.memory.links).toEqual([
      { ...link, addedAt: expect.any(String), changedAt: expect.any(String), state: "ok" },
    ]);
    expect(changed?.row.body).toMatchObject({
      action: "link-changed",
      by: "ai",
      attachment: { kind: "link", name: "dispatch.ts" },
    });

    expect(
      await unchanged(store, edit({ action: "link-changed", url: link.url, hash: "cccc" }, "ai")),
    ).toBeNull();
  });

  it("changes nothing for link-changed of a detached link", async () => {
    const store = await stored();

    await applyMemory(store, edit({ action: "attach", link }), { id: crypto.randomUUID() });
    await applyMemory(store, edit({ action: "detach", target: link.url }), {
      id: crypto.randomUUID(),
    });

    expect(
      await unchanged(store, edit({ action: "link-changed", url: link.url, hash: "bbbb" }, "ai")),
    ).toBeNull();
  });

  it("changes nothing for a replayed row id", async () => {
    const store = await stored();
    const id = crypto.randomUUID();
    const first = await applyMemory(store, edit({ action: "delete" }), { id });

    await applyMemory(store, edit({ action: "restore" }), { id: crypto.randomUUID() });

    const again = await applyMemory(store, edit({ action: "delete" }), { id });

    expect(again?.row).toEqual(first?.row);
    expect(again?.memory).toMatchObject({ state: "live", seq: 5 });
    expect(await readRows(store, ann, 0)).toHaveLength(5);
  });
});
