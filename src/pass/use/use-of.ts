import type { ClaimRow, PassUse } from "./types";

export function useOf(row: ClaimRow): PassUse {
  return {
    personId: row.personId,
    goalId: row.goalId,
    actionId: row.actionId,
    itemId: row.itemId,
    revision: row.revision,
    field: row.field,
    kind: row.kind,
    arguments: row.arguments,
    state: row.state,
    with: row.with,
    createdAt: row.createdAt,
    endedAt: row.endedAt,
    outcome: row.outcome,
  };
}
