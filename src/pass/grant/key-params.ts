import type { PassGrantKey } from "./types";

export function keyParams(key: PassGrantKey): unknown[] {
  const { personId, goalId, itemId, revision, field, kind } = key;

  return [personId, goalId, itemId, revision, field, kind];
}
