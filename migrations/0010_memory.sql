create table memory (
  person_id uuid not null references person(id),
  id uuid not null,
  scope_id uuid,
  read text not null,
  title text not null,
  "when" text,
  body text not null default '',
  links jsonb not null default '[]',
  source text not null,
  agreed boolean not null default false,
  always_seq bigint,
  always_rev bigint,
  scope_by text not null,
  read_by text not null,
  state text not null,
  replaces uuid,
  replaced_by uuid,
  from_seq bigint,
  seq bigint not null,
  created_at timestamptz not null default now(),
  state_at timestamptz not null default now(),
  primary key (person_id, id),
  foreign key (person_id, scope_id) references item (person_id, id),
  foreign key (person_id, from_seq) references thread (person_id, seq),
  foreign key (person_id, seq) references thread (person_id, seq),
  constraint memory_match_has_when check (read <> 'match' or "when" is not null),
  constraint memory_always_has_seq check (read <> 'always' or always_seq is not null)
);

create index memory_live on memory (person_id, scope_id) where state = 'live';

create table memory_file (
  person_id uuid not null,
  memory_id uuid not null,
  file_id uuid not null,
  kind text not null,
  added_at timestamptz not null default now(),
  primary key (person_id, memory_id, file_id),
  foreign key (person_id, memory_id) references memory (person_id, id),
  foreign key (person_id, file_id) references file (person_id, id)
);

create index thread_memory_opened on thread using gin ((body->'read'->'opened'))
  where kind in ('response', 'result');
