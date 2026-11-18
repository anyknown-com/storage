import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { applyMemory } from "../apply-memory/apply-memory";
import {
  ann,
  bob,
  bus,
  busBoth,
  database,
  goal,
  note,
  prompt,
  restart,
} from "../apply-memory/fixture";
import type { MemoryContent } from "../memory";
import { searchMemories } from "./search-memories";

const other = "00000000-0000-0000-0000-0000000000d3";

const free = "00000000-0000-0000-0000-0000000000d4";

const searchOnly = { read: "search", when: null } as const;

async function added(query: Query, memory: MemoryContent, personId = ann) {
  await applyMemory(
    query,
    { action: "add", personId, by: "ai", memory, files: [] },
    { id: crypto.randomUUID() },
  );
}

describe("searchMemories", () => {
  it("finds 公車 in the body inside the scopes and not in another scope", async () => {
    const query = await database();

    await added(query, note(bus, { title: "只看 307", body: "報公車時只看 307" }));
    await added(query, note(other, { scopeId: restart, title: "別的", body: "公車路線" }));
    await added(query, note(free, { scopeId: null, title: "全域", body: "坐公車" }));

    const found = await searchMemories(query, ann, ["公車"], [goal, null], 10);

    expect(found.map(({ id }) => id)).toEqual([free, bus]);
    expect(await searchMemories(query, ann, ["公車"], null, 10)).toHaveLength(3);
    expect(await searchMemories(query, bob, ["公車"], null, 10)).toEqual([]);
  });

  it("ranks a memory with both terms first, then title hits, then the newest", async () => {
    const query = await database();

    await added(query, note(busBoth, { ...searchOnly, title: "306 和 307", body: "公車" }));
    await added(query, note(bus, { ...searchOnly, title: "公車", body: "" }));
    await added(query, note(other, { ...searchOnly, title: "別的", body: "公車" }));
    await added(query, note(free, { ...searchOnly, title: "別的", body: "還是公車" }));

    const ranked = await searchMemories(query, ann, ["公車", "306"], null, 10);

    expect(ranked.map(({ id }) => id)).toEqual([busBoth, bus, free, other]);
    expect(await searchMemories(query, ann, ["公車", "306"], null, 2)).toMatchObject([
      { id: busBoth },
      { id: bus },
    ]);
  });

  it("orders 「公車」 as 6.13 draws it, a hit on when or title above a body hit", async () => {
    const query = await database();

    await added(query, note(busBoth, { ...searchOnly, title: "公車卡綁在 Apple Wallet" }));
    await added(
      query,
      note(free, { ...searchOnly, scopeId: null, title: "上班搭公車，7:40 前後班次多" }),
    );
    await added(query, note(bus, { title: "只看 306", when: "報公車時" }));
    await added(query, note(other, { ...searchOnly, title: "別的", body: "公車" }));

    const ranked = await searchMemories(query, ann, ["公車"], null, 10);

    expect(ranked.map(({ id }) => id)).toEqual([bus, free, busBoth, other]);
  });

  it("matches % and _ in a term as themselves", async () => {
    const query = await database();

    await added(query, note(bus, { title: "100%", body: "" }));
    await added(query, note(busBoth, { title: "100 分", body: "" }));
    await added(query, note(other, { title: "a_b", body: "" }));
    await added(query, note(free, { title: "axb", body: "" }));

    expect(await searchMemories(query, ann, ["0%"], null, 10)).toMatchObject([{ id: bus }]);
    expect(await searchMemories(query, ann, ["a_b"], null, 10)).toMatchObject([{ id: other }]);
  });

  it("matches when, attachment names and case, and only live memories", async () => {
    const query = await database();

    await applyMemory(
      query,
      {
        action: "add",
        personId: ann,
        by: "ai",
        memory: note(bus, { when: "Bus time" }),
        files: [{ fileId: prompt, kind: "reference" }],
      },
      { id: crypto.randomUUID() },
    );
    await added(query, note(other, { title: "BUS" }));
    await applyMemory(
      query,
      { action: "delete", personId: ann, by: "person", memoryId: other },
      { id: crypto.randomUUID() },
    );

    expect(await searchMemories(query, ann, ["bus"], null, 10)).toMatchObject([
      { id: bus, body: "", attachments: [{ kind: "reference" }] },
    ]);
    expect(await searchMemories(query, ann, ["TEMPLATE"], null, 10)).toMatchObject([{ id: bus }]);
    expect(await searchMemories(query, ann, [], null, 10)).toEqual([]);
  });
});
