import { chunkLength } from "./constants";
import { cutOf } from "./cut-of";
import type { PlainCut } from "./types";

export function textChunksOf(text: string, plainCut?: PlainCut): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (text.length - start > chunkLength) {
    const { end, kind } = cutOf(text, start);

    if (kind === "text-cut-plain") plainCut?.(kind);

    chunks.push(text.slice(start, end));
    start = end;
  }

  chunks.push(text.slice(start));

  return chunks;
}
