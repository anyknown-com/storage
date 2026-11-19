import type { Memory } from "../read-memories/read-memories";
import { hasTerm } from "./has-term";

export type Ranked = { memory: Memory; found: number; titled: number };

const namesOf = ({ attachments }: Memory) =>
  attachments.map((attachment) =>
    attachment.kind === "link" ? attachment.name : attachment.file.name,
  );

const countOf = (terms: string[], texts: string[]) =>
  terms.filter((term) => texts.some((text) => hasTerm(text, term))).length;

export function rankOf(memory: Memory, terms: string[]): Ranked {
  const heads = [memory.title, memory.when ?? ""];

  return {
    memory,
    found: countOf(terms, [...heads, memory.body, ...namesOf(memory)]),
    titled: countOf(terms, heads),
  };
}
