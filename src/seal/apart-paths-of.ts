import type { WalkedColumn } from "./types";
import type { ClearPaths } from "./walk";

export function apartPathsOf(column: WalkedColumn, by: unknown): ClearPaths {
  const paths = "apart" in column ? column.apart?.[`${by}`] : undefined;

  return Object.keys(paths ?? {});
}
