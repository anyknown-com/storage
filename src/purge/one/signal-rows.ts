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
    select d.seq, coalesce((
      select jsonb_agg(s order by o) from jsonb_array_elements(d.body->'seqs') with ordinality as e(s, o)
      where not exists (select 1 from named where named.seq = s::bigint)
    ), '[]') as kept
    from thread as d
    where d.person_id = $1 and d.kind = 'delivery'
      and exists (select 1 from named where d.body->'seqs' @> to_jsonb(named.seq))
  ),
  trimmed as (
    update thread as d set body = jsonb_set(d.body, '{seqs}', t.kept)
    from delivered as t
    where d.person_id = $1 and d.seq = t.seq and t.kept <> '[]'
  ),
  emptied as (
    delete from thread as d using delivered as t
    where d.person_id = $1 and d.seq = t.seq and t.kept = '[]'
    returning d.seq
  ),
  raised as (
    update person set seq_floor = greatest(seq_floor,
      (select max(seq) from (select seq from named union all select seq from emptied) as gone))
    where id = $1
  ),
  runs as (
    delete from signal_runs where person_id = $1 and signal_id = $2::uuid
  )
  delete from signal where person_id = $1 and id = $2::uuid`;
