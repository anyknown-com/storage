export {
  isToken,
  type Json,
  NotATokenError,
  openText,
  sealText,
  textKeyOf,
  type TextKeys,
  UnknownDataKeyError,
} from "./text";
export { type ClearPaths, isSealedWalk, type Open, openWalk, type Seal, sealWalk } from "./walk";
export {
  chunkLength,
  type Cut,
  type CutKind,
  cutOf,
  NotAChunkError,
  openChunks,
  type PlainCut,
  sealChunks,
  textChunksOf,
  textCutMarker,
  textLimit,
} from "./chunk";
export { apartPathsOf } from "./apart-paths-of";
export { clearPathsOf } from "./clear-paths-of";
export { sealInventory } from "./inventory";
export type { ColumnSeal, TableSeal, WalkedColumn } from "./types";
