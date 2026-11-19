export const recipientSql = (alias: string) => `case
  when ${alias}.kind = 'auth' and ${alias}.arguments ->> 'method' in ('GET', 'HEAD')
  then jsonb_build_object(
    'method', ${alias}.arguments -> 'method', 'url', ${alias}.arguments -> 'url',
    'headers', coalesce(${alias}.arguments -> 'headers', '{}'::jsonb)
  )
  when ${alias}.kind = 'provision' then jsonb_build_object(
    'operation', ${alias}.arguments -> 'operation', 'accountId', ${alias}.arguments -> 'accountId',
    'script', ${alias}.arguments -> 'script', 'secretName', ${alias}.arguments -> 'secretName',
    'withItemId', ${alias}.with_item_id, 'withRevision', ${alias}.with_revision,
    'withField', ${alias}.with_field
  ) end`;
