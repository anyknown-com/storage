import { describe, expect, it } from "vitest";
import type { Store } from "../../store";
import { readRows } from "../../thread/read-rows";
import { sealBody } from "../../thread/seal-body";
import { applyMemory } from "../apply-memory/apply-memory";
import { ann, bob, bus, busBoth, database, note } from "../apply-memory/fixture";
import { readMemoryUses } from "./read-memory-uses";

const unknown = "00000000-0000-0000-0000-0000000000d3";

async function used(store: Store, personId: string, kind: "response" | "input", opened: string[]) {
  const body = await sealBody(store, personId, kind, { text: "", read: { opened } });

  await store.query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1),
       gen_random_uuid(), $2, $3::jsonb)`,
    [personId, kind, JSON.stringify(body)],
  );
}

describe("readMemoryUses", () => {
  it("counts the response and result rows that opened each memory once and dates the newest", async () => {
    const store = await database();

    for (const id of [bus, busBoth])
      await applyMemory(
        store,
        { action: "add", personId: ann, by: "ai", memory: note(id), files: [] },
        { id: crypto.randomUUID() },
      );
    await used(store, ann, "response", [bus, bus]);
    await used(store, ann, "response", [busBoth, bus]);
    await used(store, ann, "input", [bus]);
    await used(store, bob, "response", [bus]);

    const rows = await readRows(store, ann, 0);
    const uses = await readMemoryUses(store, ann, [bus, busBoth, unknown]);

    expect(uses).toEqual(
      new Map([
        [bus, { uses: 2, usedAt: rows.at(-2)?.createdAt }],
        [busBoth, { uses: 1, usedAt: rows.at(-2)?.createdAt }],
        [unknown, { uses: 0, usedAt: null }],
      ]),
    );
    expect(await readMemoryUses(store, ann, [])).toEqual(new Map());
  });
});
