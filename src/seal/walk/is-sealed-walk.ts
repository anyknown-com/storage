import type { Json } from "../text";
import { isSealedAt } from "./is-sealed-at";
import { segmentsOf } from "./segments-of";
import type { ClearPaths } from "./types";

export const isSealedWalk = (value: Json, paths: ClearPaths) =>
  isSealedAt(value, segmentsOf(paths), []);
