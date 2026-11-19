import type { PassGrantKey } from "./types";

export function keyParams(key: PassGrantKey): unknown[] {
  const { personId, goalId, itemId, revision, field, kind, recipient } = key;

  return [personId, goalId, itemId, revision, field, kind, JSON.stringify(recipient)];
}
