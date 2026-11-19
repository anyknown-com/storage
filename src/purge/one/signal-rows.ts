export const signalRows = `with fired as (
    delete from thread
    where person_id = $1 and kind in ('fire', 'report') and body->>'signalId' = $2::text
  )
  delete from signal where person_id = $1 and id = $2::uuid`;
