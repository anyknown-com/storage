export const signalRows = `with asked as (
    select id::text from thread
    where person_id = $1 and kind = 'question' and body->>'signal' = $2::text
  ),
  named as (
    delete from thread
    where person_id = $1 and (
      (kind in ('signal', 'fire', 'report') and body->>'signalId' = $2::text)
      or (kind = 'question' and body->>'signal' = $2::text)
      or (kind = 'notice' and body->'signals' ? $2::text)
      or (kind = 'remind' and body->>'question' in (select id from asked))
    )
  )
  delete from signal where person_id = $1 and id = $2::uuid`;
