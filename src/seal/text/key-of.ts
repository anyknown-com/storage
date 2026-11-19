import type { TextKeys } from "./types";
import { UnknownDataKeyError } from "./unknown-data-key-error";

export function keyOf(keys: TextKeys, n: number) {
  const key = keys.keys.get(n);

  if (!key) throw new UnknownDataKeyError(n);

  return key;
}
