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
    returning seq
  ),
  delivered as (
    delete from thread as d
    where d.person_id = $1 and d.kind = 'delivery'
      and exists (select 1 from named where d.body->'seqs' @> to_jsonb(named.seq))
    returning seq
  ),
  raised as (
    update person set seq_floor = greatest(seq_floor,
      (select max(seq) from (select seq from named union all select seq from delivered) as gone))
    where id = $1
  )
  delete from signal where person_id = $1 and id = $2::uuid`;
