create table file (
  person_id uuid not null references person(id),
  id uuid not null,
  name text not null,
  key text not null,
  media_type text not null,
  size integer not null check (size > 0 and size <= 20971520),
  width integer,
  height integer,
  input_seq bigint,
  created_at timestamptz not null default now(),
  primary key (person_id, id),
  foreign key (person_id, input_seq) references thread (person_id, seq),
  check ((width is null) = (height is null))
);

create index file_sent on file (person_id, input_seq desc, id) where input_seq is not null;
