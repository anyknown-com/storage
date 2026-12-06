const keep = 20;

// reads $1 person, $2 note, $10 AI write, $11 seq, and the prior and updated rows of set-note
export const insertNoteChange = `added as (
    insert into note_change (person_id, id, note_id, seq, title_before, body_before)
    select $1, gen_random_uuid(), $2, $11::bigint, p.title, p.body from prior as p
    where $10::boolean and exists (select 1 from updated)
  ),
  trimmed as (
    delete from note_change
    where person_id = $1 and note_id = $2 and $10::boolean and exists (select 1 from updated)
      and id not in (
        select id from note_change where person_id = $1 and note_id = $2
        order by made_at desc, id limit ${keep - 1}
      )
  )`;
