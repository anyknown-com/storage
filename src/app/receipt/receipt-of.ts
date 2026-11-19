export function receiptOf(kind: string, target: string): string {
  return `receipt as (
    insert into app_receipt (person_id, frame_id, kind, app_id)
    select $1, $2, '${kind}', $3 from (${target}) as target
    on conflict (person_id, frame_id) do nothing
    returning app_id
  )`;
}
