import type { PassItemRow, StoredPassItem } from "./types";

export function storedPassItem({
  itemId,
  revision,
  keyId,
  iv,
  sealed,
  usedAt,
}: PassItemRow): StoredPassItem {
  return { itemId, revision, card: { keyId, iv, sealed }, usedAt };
}
