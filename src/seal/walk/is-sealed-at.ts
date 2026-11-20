import { isToken, type Json } from "../text";
import { restKey } from "./constants";
import { isChunkArray } from "./is-chunk-array";
import { placeOf } from "./place-of";
import type { Segments } from "./types";

export function isSealedAt(value: Json, paths: Segments, at: readonly string[]): boolean {
  const place = placeOf(paths, at);

  if (place === "clear" || isToken(value)) return true;
  if (place === "seal") return isChunkArray(value);
  if (value === null || typeof value !== "object") return false;

  if (Array.isArray(value)) {
    return value.every((child, index) => isSealedAt(child, paths, [...at, `${index}`]));
  }

  const { [restKey]: rest, ...walked } = value;

  return (
    (rest === undefined || isToken(rest)) &&
    Object.entries(walked).every(([key, child]) => isSealedAt(child, paths, [...at, key]))
  );
}
