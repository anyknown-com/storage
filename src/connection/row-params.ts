import type { ConnectionRow } from "./connection";

export function rowParams(row: ConnectionRow): unknown[] {
  return [
    row.personId,
    row.provider,
    row.method,
    row.secret,
    row.iv,
    row.keyId,
    row.hint,
    row.state,
    JSON.stringify(row.models),
    row.checkedAt,
    row.cloud ?? null,
    row.mac ?? null,
  ];
}
