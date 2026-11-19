import type { ClaimRow, PassUseClaimed } from "./types";

export function claimedOf(row: ClaimRow): PassUseClaimed {
  return {
    revision: row.claimedRevision,
    card: { keyId: row.cardKeyId, iv: row.cardIv, sealed: row.card },
    value: { keyId: row.valueKeyId, iv: row.valueIv, sealed: row.sealed },
  };
}
