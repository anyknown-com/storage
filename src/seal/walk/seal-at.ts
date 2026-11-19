import type { Json } from "../text";
import { restKey } from "./constants";
import { placeOf } from "./place-of";
import type { Seal, Segments } from "./types";

export async function sealAt(
  value: Json,
  paths: Segments,
  at: readonly string[],
  seal: Seal,
): Promise<Json> {
  const place = placeOf(paths, at);

  if (place === "clear") return value;
  if (place === "seal" || value === null || typeof value !== "object") return seal(value);

  if (Array.isArray(value)) {
    return Promise.all(
      value.map((child, index) => sealAt(child, paths, [...at, `${index}`], seal)),
    );
  }

  const walked: Record<string, Json> = {};
  const rest: Record<string, Json> = {};

  for (const [key, child] of Object.entries(value)) {
    if (placeOf(paths, [...at, key]) === "seal") rest[key] = child;
    else walked[key] = await sealAt(child, paths, [...at, key], seal);
  }

  if (Object.keys(rest).length > 0) walked[restKey] = await seal(rest);

  return walked;
}
