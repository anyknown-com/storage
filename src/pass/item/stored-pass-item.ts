import type { PassItemRow, StoredPassItem } from "./types";

export function storedPassItem({
  itemId,
  revision,
  keyId,
  iv,
  sealed,
  aiLoginPolicy,
  usedAt,
}: PassItemRow): StoredPassItem {
  return { itemId, revision, card: { keyId, iv, sealed }, aiLoginPolicy, usedAt };
}
