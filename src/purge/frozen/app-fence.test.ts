import { describe, expect, it } from "vitest";
import { createApp } from "../../app/create-app";
import { flow, intend, newApp, run } from "../../app/fixture";
import { readFile } from "../../file/read-file";
import { newFile, storeFile } from "../../file/fixture";
import { applyMemory } from "../../memory/apply-memory/apply-memory";
import { ann, bus, busBoth, database, note } from "../../memory/apply-memory/fixture";
import { rankMemories } from "../../memory/search/rank-memories";
import { readSearchMemories } from "../../memory/search/read-search-memories";
import type { Store } from "../../store";
import { readBefore } from "../../thread/read-before";
import { readLatest } from "../../thread/read-latest";
import { readRow } from "../../thread/read-row";
import { readRows } from "../../thread/read-rows";
import { createPurgeJob } from "../job/create-purge-job";
import { empty } from "../job/fixture";
import { append } from "../one/fixture";
import { purgeOne } from "../one/purge-one";
import { readPurgeState } from "./read-purge-state";

const shot = "00000000-0000-0000-0000-0000000000f4";

const target = { kind: "part", part: { selector: "#go", label: "出發", tag: "button" } };

async function withApp(): Promise<Store> {
  const store = await database();

  await intend(store.query, "a");
  await createApp(store, newApp(), { id: crypto.randomUUID(), runId: run, model: "fake" });

  return store;
}

async function feedback(store: Store, text: string, id = crypto.randomUUID()) {
  return {
    id,
    seq: await append(store, ann, "input", { text, app: { appId: flow, version: 1, target } }, id),
  };
}

async function fence(store: Store, what: "app" | "file" | "memory" | "signal" = "app", id = flow) {
  return createPurgeJob(store.query, {
    personId: ann,
    id: crypto.randomUUID(),
    what,
    target: id,
    inventory: empty,
  });
}

async function addMemory(store: Store, memoryId: string, fromSeq: number, files = [] as string[]) {
  return applyMemory(
    store,
    {
      action: "add",
      personId: ann,
      by: "ai",
      memory: note(memoryId, { fromSeq }),
      files: files.map((fileId) => ({ fileId, kind: "reference" as const })),
    },
    { id: crypto.randomUUID() },
  );
}

const ids = async (store: Store) =>
  (await store.query<{ id: string }>("select id from thread where person_id = $1", [ann])).map(
    ({ id }) => id,
  );

const seqsOf = (rows: { seq: number }[]) => rows.map(({ seq }) => seq);

describe("the app purge fence", () => {
  it("keeps a row a memory named first, writes no memory that names a frozen seq, and deletes exactly the frozen ids", async () => {
    const store = await withApp();
    const named = await feedback(store, "按鈕改藍色");
    const frozen = await feedback(store, "標題太小");

    await addMemory(store, bus, named.seq);

    const job = await fence(store);

    expect(job.inventory.frozenRows).toEqual([frozen]);
    expect(await addMemory(store, busBoth, frozen.seq)).toBeNull();
    expect(
      await applyMemory(
        store,
        {
          action: "replace",
          personId: ann,
          by: "ai",
          memory: note(busBoth, { fromSeq: frozen.seq }),
          replaces: bus,
        },
        { id: crypto.randomUUID() },
      ),
    ).toBeNull();

    const before = await ids(store);

    await purgeOne(store.query, ann, "app", flow);

    const after = await ids(store);

    expect(after).toContain(named.id);
    expect(before.filter((id) => !after.includes(id))).toEqual([frozen.id]);
  });

  it("leaves a frozen file out of memory reads and refuses to read it once the fence is in", async () => {
    const store = await withApp();
    const fed = await feedback(store, "按鈕改藍色");

    await storeFile(store, { ...newFile(shot), name: "畫面.png", key: `${ann}/${shot}/attempt-1` });
    await store.query("update file set input_seq = $2 where id = $1", [shot, fed.seq]);
    await addMemory(store, bus, 1, [shot]);

    const found = async () =>
      rankMemories((await readSearchMemories(store, ann, 0)).memories, ["畫面"], null, 10);

    expect(await found()).toHaveLength(1);

    const job = await fence(store);

    expect(job.inventory.frozenFileIds).toEqual([shot]);
    expect(job.inventory.keys).toEqual([`${ann}/${shot}/attempt-1`]);
    expect(await found()).toEqual([]);
    expect(await readFile(store, ann, shot)).toBeNull();
  });

  it("raises purge_epoch at every fence and reads it with the frozen seqs in one state", async () => {
    const store = await withApp();
    const frozen = await feedback(store, "按鈕改藍色");
    const first = await readPurgeState(store, ann);

    expect(first).toMatchObject({ frozenSeqs: [], purgeEpoch: 0 });

    for (const what of ["file", "memory", "signal"] as const)
      await fence(store, what, crypto.randomUUID());
    await fence(store);

    expect(await readPurgeState(store, ann)).toEqual({
      frozenSeqs: [frozen.seq],
      purgeEpoch: 4,
      searchEpoch: first.searchEpoch,
    });
  });

  it("leaves the frozen rows out of every thread read before the row delete and still fills a page", async () => {
    const store = await withApp();
    const kept: number[] = [];

    for (const text of ["一", "二", "三"]) kept.push(await append(store, ann, "input", { text }));

    const frozen = [await feedback(store, "按鈕改藍色"), await feedback(store, "標題太小")];

    await fence(store);

    expect(seqsOf(await readLatest(store, ann, 3))).toEqual(kept);
    expect(seqsOf(await readBefore(store, ann, frozen[1].seq + 1, 3))).toEqual(kept);
    expect(seqsOf(await readRows(store, ann, kept[0] - 1, 3))).toEqual(kept);
    expect(await readRow(store, ann, frozen[0].id)).toBeNull();
  });
});
