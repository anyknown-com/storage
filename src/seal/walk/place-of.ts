import type { Place, Segments } from "./types";

export function placeOf(paths: Segments, at: readonly string[]): Place {
  const below = paths.filter((path) =>
    at.every((segment, index) => path[index] === "*" || path[index] === segment),
  );

  if (below.some((path) => path.length === at.length)) return "clear";

  return below.some((path) => path.length > at.length) ? "walk" : "seal";
}
