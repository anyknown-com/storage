import { describe, expect, it } from "vitest";
import { bus, busBoth, goal, restart } from "../apply-memory/fixture";
import { rankMemories } from "./rank-memories";
import type { SearchMemory } from "./types";

const other = "00000000-0000-0000-0000-0000000000d3";

const free = "00000000-0000-0000-0000-0000000000d4";

let created = 0;

function memory(id: string, fields: Partial<SearchMemory> = {}): SearchMemory {
  created += 1;

  return {
    id,
    scope: { id: goal, title: "日常" },
    read: "search",
    title: "",
    when: null,
    body: "",
    bodyCut: false,
    source: "ai",
    agreed: false,
    scopeBy: "ai",
    readBy: "ai",
    cite: true,
    category: null,
    state: "live",
    replaces: null,
    replacedBy: null,
    attachments: [],
    fromSeq: 1,
    rev: created,
    createdAt: new Date(created * 1000),
    stateAt: new Date(created * 1000),
    ...fields,
  };
}

const ids = (memories: SearchMemory[]) => memories.map(({ id }) => id);

describe("rankMemories", () => {
  it("finds 公車 in the body inside the scopes and not in another scope", () => {
    const memories = [
      memory(bus, { title: "只看 307", body: "報公車時只看 307" }),
      memory(other, { scope: { id: restart, title: "anyknown 重來" }, body: "公車路線" }),
      memory(free, { scope: null, title: "全域", body: "坐公車" }),
    ];

    expect(ids(rankMemories(memories, ["公車"], [goal, null], 10))).toEqual([free, bus]);
    expect(rankMemories(memories, ["公車"], null, 10)).toHaveLength(3);
  });

  it("ranks a memory with both terms first, then title hits, then the newest", () => {
    const memories = [
      memory(busBoth, { title: "306 和 307", body: "公車" }),
      memory(bus, { title: "公車" }),
      memory(other, { title: "別的", body: "公車" }),
      memory(free, { title: "別的", body: "還是公車" }),
    ];

    expect(ids(rankMemories(memories, ["公車", "306"], null, 10))).toEqual([
      busBoth,
      bus,
      free,
      other,
    ]);
    expect(ids(rankMemories(memories, ["公車", "306"], null, 2))).toEqual([busBoth, bus]);
  });

  it("orders 「公車」 as 6.13 draws it, a hit on when or title above a body hit", () => {
    const memories = [
      memory(busBoth, { title: "公車卡綁在 Apple Wallet" }),
      memory(free, { scope: null, title: "上班搭公車，7:40 前後班次多" }),
      memory(bus, { title: "只看 306", when: "報公車時" }),
      memory(other, { title: "別的", body: "公車" }),
    ];

    expect(ids(rankMemories(memories, ["公車"], null, 10))).toEqual([bus, free, busBoth, other]);
  });

  it("matches % and _ in a term as themselves", () => {
    const memories = [
      memory(bus, { title: "100%" }),
      memory(busBoth, { title: "100 分" }),
      memory(other, { title: "a_b" }),
      memory(free, { title: "axb" }),
    ];

    expect(ids(rankMemories(memories, ["0%"], null, 10))).toEqual([bus]);
    expect(ids(rankMemories(memories, ["a_b"], null, 10))).toEqual([other]);
  });

  it("matches when, file and link names and case, and nothing for no term", () => {
    const memories = [
      memory(bus, {
        when: "Bus time",
        attachments: [
          {
            kind: "reference",
            file: {
              id: crypto.randomUUID(),
              name: "prompt-template.md",
              mediaType: "text/markdown",
              size: 1,
              width: null,
              height: null,
            },
            addedAt: new Date(0),
          },
          {
            kind: "link",
            url: "https://github.com/a/b",
            name: "dispatch.ts",
            state: "ok",
            addedAt: new Date(0),
            changedAt: null,
          },
        ],
      }),
    ];

    expect(ids(rankMemories(memories, ["bus"], null, 10))).toEqual([bus]);
    expect(ids(rankMemories(memories, ["TEMPLATE"], null, 10))).toEqual([bus]);
    expect(ids(rankMemories(memories, ["Dispatch"], null, 10))).toEqual([bus]);
    expect(rankMemories(memories, [], null, 10)).toEqual([]);
  });

  it("cuts the body of a found memory at 300", () => {
    const [found] = rankMemories(
      [memory(bus, { body: "公車" + "看".repeat(300) })],
      ["公車"],
      null,
      10,
    );

    expect(found).toMatchObject({ body: "公車" + "看".repeat(298), bodyCut: true });
  });
});
