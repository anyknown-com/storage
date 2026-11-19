import type { Json } from "../text";
import { sealAt } from "./seal-at";
import { segmentsOf } from "./segments-of";
import type { ClearPaths, Seal } from "./types";

export const sealWalk = (value: Json, paths: ClearPaths, seal: Seal) =>
  sealAt(value, segmentsOf(paths), [], seal);
