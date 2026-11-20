import type { PlainCut } from "../chunk";
import type { Json } from "../text";
import { sealAt } from "./seal-at";
import { segmentsOf } from "./segments-of";
import type { ClearPaths, Seal } from "./types";

export const sealWalk = (
  value: Json,
  paths: ClearPaths,
  seal: Seal,
  apart: ClearPaths = [],
  plainCut?: PlainCut,
) => sealAt(value, segmentsOf(paths), segmentsOf(apart), [], seal, plainCut);
