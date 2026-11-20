import { type PlainCut, sealChunks } from "../chunk";
import type { Json } from "../text";
import { restKey } from "./constants";
import { placeOf } from "./place-of";
import type { Seal, Segments } from "./types";

const isApart = (apart: Segments, at: readonly string[]) =>
  apart.some(
    (path) =>
      path.length === at.length &&
      at.every((segment, index) => path[index] === "*" || path[index] === segment),
  );

export async function sealAt(
  value: Json,
  paths: Segments,
  apart: Segments,
  at: readonly string[],
  seal: Seal,
  plainCut?: PlainCut,
): Promise<Json> {
  const place = placeOf(paths, at);

  if (place === "clear") return value;
  if (place === "seal" || value === null || typeof value !== "object") return seal(value);

  if (Array.isArray(value)) {
    return Promise.all(
      value.map((child, index) => sealAt(child, paths, apart, [...at, `${index}`], seal, plainCut)),
    );
  }

  const walked: Record<string, Json> = {};
  const rest: Record<string, Json> = {};

  for (const [key, child] of Object.entries(value)) {
    const childAt = [...at, key];

    if (placeOf(paths, childAt) !== "seal") {
      walked[key] = await sealAt(child, paths, apart, childAt, seal, plainCut);
    } else if (typeof child === "string" && isApart(apart, childAt)) {
      walked[key] = await sealChunks(child, seal, plainCut);
    } else rest[key] = child;
  }

  if (Object.keys(rest).length > 0) walked[restKey] = await seal(rest);

  return walked;
}
