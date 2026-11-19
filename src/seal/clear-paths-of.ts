import type { WalkedColumn } from "./types";
import type { ClearPaths } from "./walk";

export function clearPathsOf(column: WalkedColumn, by?: unknown): ClearPaths {
  const paths = "walk" in column ? column.walk : column.walks[`${by}`];

  return Object.keys(paths ?? {});
}
