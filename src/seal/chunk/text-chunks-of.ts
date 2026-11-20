import { chunkLength } from "./constants";
import { cutOf } from "./cut-of";

export function textChunksOf(text: string): string[] {
  const chunks: string[] = [];
  let start = 0;

  while (text.length - start > chunkLength) {
    const { end } = cutOf(text, start);

    chunks.push(text.slice(start, end));
    start = end;
  }

  chunks.push(text.slice(start));

  return chunks;
}
