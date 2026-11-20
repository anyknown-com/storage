import type { Seal } from "../walk/types";
import { textChunksOf } from "./text-chunks-of";

export async function sealChunks(text: string, seal: Seal): Promise<string[]> {
  const chunks = textChunksOf(text);
  const tokens: string[] = [];

  for (const [at, part] of chunks.entries()) tokens.push(await seal([at, chunks.length, part]));

  return tokens;
}
