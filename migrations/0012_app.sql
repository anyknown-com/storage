create table app (
  id uuid primary key,
  person_id uuid not null references person(id),
  slug text not null unique,
  title text not null,
  visibility text not null default 'private' check (visibility in ('private', 'named', 'public')),
  version integer not null,
  shared_version integer,
  item_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_shared_not_after_newest check (shared_version is null or shared_version <= version)
);

create index app_person on app (person_id, updated_at desc);

create table app_version (
  app_id uuid not null references app(id),
  version integer not null,
  manifest jsonb not null,
  note text not null,
  restored_from integer,
  run_id uuid,
  model text,
  created_at timestamptz not null default now(),
  primary key (app_id, version)
);

create table app_viewer (
  app_id uuid not null references app(id),
  email text not null check (email = lower(email)),
  added_at timestamptz not null default now(),
  seen_at timestamptz,
  primary key (app_id, email)
);

create table app_comment (
  app_id uuid not null references app(id),
  id uuid not null,
  number integer,
  author uuid not null references person(id),
  parent_id uuid,
  text text not null check (length(text) between 1 and 2000),
  target jsonb,
  version integer not null,
  input_seq bigint,
  adopted_seq bigint,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (app_id, id),
  unique (app_id, number)
);

create table app_receipt (
  person_id uuid not null references person(id),
  frame_id uuid not null,
  kind text not null,
  app_id uuid not null references app(id),
  created_at timestamptz not null default now(),
  primary key (person_id, frame_id)
);
