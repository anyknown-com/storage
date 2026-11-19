import type { Query } from "../../query";

const targetOf = (alias: string) => `case when ${alias}.kind = 'auth'
  then jsonb_build_object('method', ${alias}.arguments -> 'method', 'url', ${alias}.arguments -> 'url')
  else jsonb_build_object(
    'operation', ${alias}.arguments -> 'operation', 'accountId', ${alias}.arguments -> 'accountId',
    'script', ${alias}.arguments -> 'script', 'secretName', ${alias}.arguments -> 'secretName'
  ) end`;

const select = `select exists (
    select 1 from pass_use as u join pass_use as earlier
      on earlier.person_id = u.person_id and earlier.item_id = u.item_id
        and earlier.field = u.field and earlier.kind = u.kind and earlier.state = 'unknown'
        and earlier.action_id <> u.action_id and ${targetOf("earlier")} = ${targetOf("u")}
    where u.person_id = $1 and u.action_id = $2
  ) as "unknownBefore"`;

export async function unknownBeforeOf(
  query: Query,
  personId: string,
  actionId: string,
): Promise<boolean> {
  const [row] = await query<{ unknownBefore: boolean }>(select, [personId, actionId]);

  return row.unknownBefore;
}
