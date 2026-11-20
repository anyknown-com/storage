import type { Json } from "../text";
import type { Open } from "../walk/types";
import { NotAChunkError } from "./not-a-chunk-error";

const partOf = (chunk: Json, at: number, of: number) => {
  if (!Array.isArray(chunk) || chunk.length !== 3) throw new NotAChunkError();

  const [chunkAt, chunkOf, part] = chunk;

  if (chunkAt !== at || chunkOf !== of || typeof part !== "string") throw new NotAChunkError();

  return part;
};

export async function openChunks(tokens: readonly string[], open: Open): Promise<string> {
  if (tokens.length === 0) throw new NotAChunkError();

  let text = "";

  for (const [at, token] of tokens.entries()) text += partOf(await open(token), at, tokens.length);

  return text;
}
