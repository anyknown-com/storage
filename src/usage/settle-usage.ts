import type { Query } from "../query";
import type { UsageReservation } from "./usage";

const statement = `update usage set amount = greatest(0, amount + $5::bigint - $4::bigint)
  where owner in ($1, $2) and day = $3::date and kind = $6`;

// used = null (the answer had no usage) keeps the whole reservation
export async function settleUsage(
  query: Query,
  reservation: UsageReservation,
  used: number | null,
): Promise<void> {
  if (used === null) return;

  const { owners, day, kind, amount } = reservation;

  await query(statement, [owners.person, owners.platform, day, amount, used, kind]);
}
