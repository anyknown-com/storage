import type { Memory } from "../read-memories/read-memories";
import { type Ranked, rankOf } from "./rank-of";

const bodyCut = 300;

const byRank = (a: Ranked, b: Ranked) =>
  b.found - a.found ||
  b.titled - a.titled ||
  b.memory.createdAt.getTime() - a.memory.createdAt.getTime() ||
  (a.memory.id < b.memory.id ? -1 : 1);

function cut(memory: Memory): Memory {
  const body = Array.from(memory.body);

  return { ...memory, body: body.slice(0, bodyCut).join(""), bodyCut: body.length > bodyCut };
}

export function rankMemories(
  memories: Memory[],
  terms: string[],
  scopeIds: (string | null)[] | null,
  limit: number,
): Memory[] {
  const inScopes = (memory: Memory) =>
    scopeIds === null || scopeIds.includes(memory.scope?.id ?? null);

  return memories
    .filter(inScopes)
    .map((memory) => rankOf(memory, terms))
    .filter(({ found }) => found > 0)
    .toSorted(byRank)
    .slice(0, limit)
    .map(({ memory }) => cut(memory));
}
