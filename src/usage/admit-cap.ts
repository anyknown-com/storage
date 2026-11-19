import type { Store } from "../store";
import { today } from "./usage";

const statement = `insert into usage (owner, day, kind, amount)
  select $1, ${today}, $2, 1 where $3::bigint >= 1
  on conflict (owner, day, kind) do update set amount = usage.amount + 1
    where usage.amount < $3::bigint
  returning 1 as admitted`;

export async function admitCap(
  { query }: Store,
  cap: { owner: string; kind: string; limit: number },
): Promise<"ok" | "refused"> {
  const written = await query(statement, [cap.owner, cap.kind, cap.limit]);

  return written.length > 0 ? "ok" : "refused";
}
