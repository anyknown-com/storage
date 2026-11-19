export const memoryRows = `with recursive versions as (
    select id, replaces from memory where person_id = $1 and id = $2::uuid
    union
    select m.id, m.replaces from memory as m join versions as v
      on m.id = v.replaces or m.replaces = v.id
    where m.person_id = $1
  ),
  links as (
    delete from memory_file where person_id = $1 and memory_id in (select id from versions)
  ),
  recorded as (
    delete from thread
    where person_id = $1 and kind = 'memory' and body->>'memoryId' in (select id::text from versions)
  )
  delete from memory where person_id = $1 and id in (select id from versions)`;
