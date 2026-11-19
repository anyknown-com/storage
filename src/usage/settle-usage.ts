import type { Store } from "../store";
import type { UsageReservation } from "./usage";

const statement = `update usage set amount = greatest(0, amount + $5::bigint - $4::bigint)
  where owner in ($1, $2) and day = $3::date and kind = $6`;

export async function settleUsage(
  { query }: Store,
  reservation: UsageReservation,
  used: number,
): Promise<void> {
  const { owners, day, kind, amount } = reservation;

  await query(statement, [owners.person, owners.platform, day, amount, used, kind]);
}
