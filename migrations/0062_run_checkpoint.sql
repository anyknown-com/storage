create table if not exists run_checkpoint (
  person_id uuid not null references person(id) on delete cascade,
  epoch bigint not null check (epoch >= 0),
  sub_thread_id uuid,
  task_id text not null,
  seq bigint not null check (seq >= 0),
  version integer not null default 1 check (version > 0),
  claimed boolean not null default false,
  body text,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (person_id, epoch, sub_thread_id, task_id, seq),
  foreign key (person_id, sub_thread_id) references sub_thread(person_id, id) on delete cascade
);

create index if not exists run_checkpoint_live
  on run_checkpoint (person_id, epoch, updated_at) where body is not null;

create or replace function erase_run_checkpoints() returns trigger
language plpgsql set search_path = pg_catalog, public
as $$ begin delete from public.run_checkpoint where person_id = new.id and epoch <> new.purge_epoch; return new; end; $$;

create or replace trigger erase_old_run_checkpoints after update of purge_epoch on person
  for each row when (old.purge_epoch <> new.purge_epoch)
  execute function erase_run_checkpoints();
