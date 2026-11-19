import type { Store } from "../store";
import { today, type UsageCaps, type UsageOwners, type UsageReservation } from "./usage";

// An owner over its cap writes -1, so the check fails the whole statement and neither row changes.
const statement = `insert into usage (owner, day, kind, amount)
  select c.owner, ${today}, $3, case when $4::bigint <= c.cap then $4::bigint else -1 end
  from (values ($1, $5::bigint), ($2, $6::bigint)) as c (owner, cap)
  on conflict (owner, day, kind) do update set amount = case
    when usage.amount + $4::bigint <= (case when usage.owner = $1 then $5::bigint else $6::bigint end)
    then usage.amount + $4::bigint else -1 end
  returning day::text as day`;

const overCap = (error: unknown) =>
  error instanceof Error && error.message.includes("usage_amount_not_negative");

export async function admitUsage(
  { query }: Store,
  owners: UsageOwners,
  kind: string,
  amount: number,
  caps: UsageCaps,
): Promise<UsageReservation | null> {
  const params = [owners.person, owners.platform, kind, amount, caps.person, caps.platform];

  const written = await query<{ day: string }>(statement, params).catch((error: unknown) => {
    if (overCap(error)) return null;

    throw error;
  });

  const [row] = written ?? [];

  return row ? { owners, day: row.day, kind, amount } : null;
}
