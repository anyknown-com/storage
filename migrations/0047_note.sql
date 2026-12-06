create table if not exists note (
  person_id uuid not null references person(id),
  id uuid not null,
  title text not null,
  preview text not null,
  body text not null,
  tag text,
  pinned boolean not null default false,
  access text not null default 'private',
  ai_edited_at timestamptz,
  ai_seq bigint,
  revision uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (person_id, id),
  constraint note_access_known check (access in ('private', 'read', 'write'))
);

create index if not exists note_list
  on note (person_id, pinned desc, updated_at desc, id);

create table if not exists note_change (
  person_id uuid not null references person(id),
  id uuid not null,
  note_id uuid not null,
  seq bigint,
  title_before text not null,
  body_before text not null,
  made_at timestamptz not null default now(),
  primary key (person_id, id),
  foreign key (person_id, note_id) references note (person_id, id) on delete cascade
);

create index if not exists note_change_note
  on note_change (person_id, note_id, made_at desc);
