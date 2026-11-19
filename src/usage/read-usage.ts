import type { Store } from "../store";
import { today, type UsageRow } from "./usage";

const select = `select kind, amount::float8 as amount from usage
  where owner = $1 and day = ${today}
  order by kind`;

export function readUsage({ query }: Store, owner: string): Promise<UsageRow[]> {
  return query<UsageRow>(select, [owner]);
}
