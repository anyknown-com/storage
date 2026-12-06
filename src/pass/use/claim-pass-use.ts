import type { Store } from "../../store";
import { claimStatement } from "./claim-statement";
import { claimedOf } from "./claimed-of";
import { coveringGrantsOf } from "./covering-grants-of";
import { openUse } from "./open-use";
import { personClosed } from "./person-closed";
import type { ClaimRow, PassUseClaim, PassUseRefusal } from "./types";
import { useOf } from "./use-of";

export async function claimPassUse(
  store: Store,
  personId: string,
  goalId: string,
  actionId: string,
  path: "dispatch" | "fill" = "dispatch",
): Promise<PassUseClaim | PassUseRefusal> {
  const covering = await coveringGrantsOf(store, personId, goalId, actionId);

  const rows = await store
    .query<ClaimRow>(claimStatement, [personId, goalId, actionId, covering, path])
    .catch((error: unknown) => {
      if (personClosed(error)) return null;

      throw error;
    });

  if (!rows) return { refused: "closed" };

  const item = rows.find((row) => row.role === "item");
  const withItem = rows.find((row) => row.role === "with");
  const [first] = rows;

  if (!first) return { refused: "not-approved" };
  if (first.refused === "not-open") return { refused: "not-open", state: first.priorState };
  if (first.refused) return { refused: first.refused };
  if (!item) return { refused: "stale" };

  return {
    use: await openUse(store, useOf(item)),
    item: claimedOf(item),
    ...(withItem && { with: claimedOf(withItem) }),
  };
}
