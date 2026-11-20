import { openChunks } from "../chunk";
import { isToken, type Json, NotATokenError } from "../text";
import { restKey } from "./constants";
import { isChunkArray } from "./is-chunk-array";
import { openTokensIn } from "./open-tokens-in";
import { placeOf } from "./place-of";
import type { Open, Segments } from "./types";

export async function openAt(
  value: Json,
  paths: Segments,
  at: readonly string[],
  open: Open,
): Promise<Json> {
  const place = placeOf(paths, at);

  if (place === "clear") return openTokensIn(value, open);
  if (isToken(value)) return open(value);
  if (place === "seal" && isChunkArray(value)) return openChunks(value, open);
  if (place === "seal" || value === null || typeof value !== "object") throw new NotATokenError();

  if (Array.isArray(value)) {
    return Promise.all(
      value.map((child, index) => openAt(child, paths, [...at, `${index}`], open)),
    );
  }

  const { [restKey]: rest, ...walked } = value;
  const opened: Record<string, Json> = {};

  for (const [key, child] of Object.entries(walked)) {
    opened[key] = await openAt(child, paths, [...at, key], open);
  }

  if (rest === undefined) return opened;
  if (!isToken(rest)) throw new NotATokenError();

  return { ...opened, ...((await open(rest)) as Record<string, Json>) };
}
