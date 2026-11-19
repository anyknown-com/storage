import type { Json } from "../text";
import { openAt } from "./open-at";
import { segmentsOf } from "./segments-of";
import type { ClearPaths, Open } from "./types";

export const openWalk = (value: Json, paths: ClearPaths, open: Open) =>
  openAt(value, segmentsOf(paths), [], open);
