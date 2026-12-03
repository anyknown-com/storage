import type { SearchMemory } from "./types";
import { hasTerm } from "./has-term";

export type Ranked = { memory: SearchMemory; found: number; titled: number };

const namesOf = ({ attachments }: SearchMemory) =>
  attachments.map((attachment) =>
    attachment.kind === "link" ? attachment.name : attachment.file.name,
  );

const countOf = (terms: string[], texts: string[]) =>
  terms.filter((term) => texts.some((text) => hasTerm(text, term))).length;

export function rankOf(memory: SearchMemory, terms: string[]): Ranked {
  const heads = [memory.title, memory.when ?? ""];

  return {
    memory,
    found: countOf(terms, [...heads, memory.body, ...namesOf(memory)]),
    titled: countOf(terms, heads),
  };
}
