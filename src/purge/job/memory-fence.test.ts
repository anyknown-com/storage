import { describe, expect, it } from "vitest";
import { applyMemory } from "../../memory/apply-memory/apply-memory";
import { ann, bus, busBoth, database, note } from "../../memory/apply-memory/fixture";
import type { Query } from "../../query";
import { purgeOne } from "../one/purge-one";
import { createPurgeJob } from "./create-purge-job";

const empty = { keys: [], prefixes: [], appIds: [], workspaceScopes: [], authUserIds: [] };

const memoryIds = async (query: Query) =>
  (
    await query<{ id: string }>("select id from memory where person_id = $1 order by id", [ann])
  ).map(({ id }) => id);

async function twoVersions() {
  const store = await database();

  await applyMemory(
    store,
    { action: "add", personId: ann, by: "ai", memory: note(bus), files: [] },
    { id: crypto.randomUUID() },
  );
  await applyMemory(
    store,
    { action: "replace", personId: ann, by: "ai", replaces: bus, memory: note(busBoth) },
    { id: crypto.randomUUID() },
  );

  return store.query;
}

const fence = (query: Query, target: string) =>
  createPurgeJob(query, {
    personId: ann,
    id: crypto.randomUUID(),
    what: "memory",
    target,
    inventory: empty,
  });

describe("the memory purge fence", () => {
  it("freezes the id of every version and raises purge_epoch in the fence", async () => {
    const query = await twoVersions();

    const [before] = await query<{ epoch: number }>(
      "select purge_epoch::int as epoch from person where id = $1",
      [ann],
    );

    const job = await fence(query, bus);

    expect(job.inventory.frozenMemoryIds).toEqual([bus, busBoth]);
    expect(job.inventory.revokedUploads).toEqual([]);
    expect(job.inventory.format).toBe(2);
    expect(
      await query<{ epoch: number }>("select purge_epoch::int as epoch from person where id = $1", [
        ann,
      ]),
    ).toEqual([{ epoch: before.epoch + 1 }]);
  });

  it("deletes by the frozen ids, also a version whose link to the others is gone", async () => {
    const query = await twoVersions();

    await fence(query, busBoth);
    await query("update memory set replaces = null where id = $1", [busBoth]);
    await purgeOne(query, ann, "memory", busBoth);

    expect(await memoryIds(query)).toEqual([]);
  });

  it("deletes nothing without an open fence", async () => {
    const query = await twoVersions();

    await purgeOne(query, ann, "memory", bus);

    expect(await memoryIds(query)).toEqual([bus, busBoth]);
  });
});
