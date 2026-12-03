import type { Store } from "../../store";
import type { MemoryUses } from "./types";

const uses = `select o.id, u.uses, u."usedAt" from unnest($2::text[]) as o(id)
  cross join lateral (
    select count(*)::int as uses, max(t.created_at) as "usedAt" from thread as t
    where t.person_id = $1 and t.kind in ('response', 'result')
      and t.body->'read'->'opened' ? o.id
  ) as u`;

export async function readMemoryUses(
  store: Store,
  personId: string,
  ids: string[],
): Promise<Map<string, MemoryUses>> {
  const rows = await store.query<MemoryUses & { id: string }>(uses, [personId, ids]);

  return new Map(rows.map(({ id, ...used }) => [id, used]));
}
