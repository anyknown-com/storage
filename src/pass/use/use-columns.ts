export const useColumns = (alias: string) => `${alias}.person_id as "personId",
  ${alias}.goal_id as "goalId", ${alias}.action_id as "actionId", ${alias}.item_id as "itemId",
  ${alias}.revision, ${alias}.field, ${alias}.kind, ${alias}.arguments, ${alias}.state,
  case when ${alias}.with_item_id is null then null else jsonb_build_object(
    'itemId', ${alias}.with_item_id, 'revision', ${alias}.with_revision, 'field', ${alias}.with_field
  ) end as "with",
  ${alias}.created_at as "createdAt", ${alias}.ended_at as "endedAt", ${alias}.outcome`;
