import { textKeyOf } from "./text-key-of";
import type { TextKeys } from "./types";

export async function randomTextKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const dataKey = await crypto.subtle.importKey("raw", bytes, "HKDF", false, ["deriveKey"]);

  return textKeyOf(dataKey);
}

export const textKeysOf = (current: number, keys: Record<number, CryptoKey>): TextKeys => ({
  current,
  keys: new Map(Object.entries(keys).map(([n, key]) => [Number(n), key])),
});
