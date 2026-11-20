// Deletes the versions the fence froze into the open job, by id.
export const memoryRows = `with recursive fence as (
    select inventory from purge_job
    where person_id = $1 and what = 'memory' and target = $2::text and state = 'open'
  ),
  versions as (
    select v::uuid as id from fence cross join jsonb_array_elements_text(inventory->'frozenMemoryIds') as v
  ),
  answers as (
    select a.body->>'question' as id from thread as a
    join memory as m on m.person_id = $1 and m.from_seq = a.seq
    where a.person_id = $1 and a.kind = 'input' and m.id in (select id from versions)
  ),
  asked as (
    select id::text, body->>'reAsks' as "reAsks" from thread
    where person_id = $1 and kind = 'question' and body->'proposal' ? 'memory'
      and (body->'proposal'->'memory'->>'memoryId' in (select id::text from versions)
        or id::text in (select id from answers))
    union
    select q.id::text, q.body->>'reAsks' from thread as q join asked as a
      on q.id::text = a."reAsks" or q.body->>'reAsks' = a.id
    where q.person_id = $1 and q.kind = 'question'
  ),
  links as (
    delete from memory_file where person_id = $1 and memory_id in (select id from versions)
  ),
  recorded as (
    delete from thread
    where person_id = $1 and (
      (kind = 'memory' and body->>'memoryId' in (select id::text from versions))
      or (kind = 'question' and id::text in (select id from asked))
      or (kind = 'remind' and body->>'question' in (select id from asked))
    )
    returning seq
  ),
  raised as (
    update person set seq_floor = greatest(seq_floor, (select max(seq) from recorded)) where id = $1
  )
  delete from memory where person_id = $1 and id in (select id from versions)`;
