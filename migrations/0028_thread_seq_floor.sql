alter table person add column seq_floor bigint not null default 0;

update person set seq_floor = coalesce((select max(seq) from thread where person_id = person.id), 0);

create function thread_next_seq(person_id uuid, n integer default 1) returns bigint
language sql
as $$
  update person set seq_floor = seq_floor + $2 where id = $1 returning seq_floor - $2 + 1
$$;
