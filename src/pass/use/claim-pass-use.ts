import type { Query } from "../../query";
import { claimStatement } from "./claim-statement";
import { claimedOf } from "./claimed-of";
import { personClosed } from "./person-closed";
import type { ClaimRow, PassUseClaim, PassUseRefusal } from "./types";
import { useOf } from "./use-of";

export async function claimPassUse(
  query: Query,
  personId: string,
  goalId: string,
  actionId: string,
): Promise<PassUseClaim | PassUseRefusal> {
  const rows = await query<ClaimRow>(claimStatement, [personId, goalId, actionId]).catch(
    (error: unknown) => {
      if (personClosed(error)) return null;

      throw error;
    },
  );

  if (!rows) return { refused: "closed" };

  const item = rows.find((row) => row.role === "item");
  const withItem = rows.find((row) => row.role === "with");
  const [first] = rows;

  if (!first) return { refused: "not-approved" };
  if (first.refused === "not-open") return { refused: "not-open", state: first.priorState };
  if (first.refused) return { refused: first.refused };
  if (!item) return { refused: "stale" };

  return {
    use: useOf(item),
    item: claimedOf(item),
    ...(withItem && { with: claimedOf(withItem) }),
  };
}
