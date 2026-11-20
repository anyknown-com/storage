import type { Seal } from "../walk/types";
import { textChunksOf } from "./text-chunks-of";
import type { PlainCut } from "./types";

export async function sealChunks(text: string, seal: Seal, plainCut?: PlainCut): Promise<string[]> {
  const chunks = textChunksOf(text, plainCut);
  const tokens: string[] = [];

  for (const [at, part] of chunks.entries()) tokens.push(await seal([at, chunks.length, part]));

  return tokens;
}
