create table if not exists feedback (
  person_id uuid not null references person(id),
  id uuid not null,
  text text not null,
  screen jsonb not null,
  version text not null,
  build text not null,
  shot_key text,
  state text not null default 'received',
  session_url text,
  branch text,
  commit text,
  suites jsonb not null default '[]',
  summary text,
  cause text,
  unsure text,
  report_hash text,
  made_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (person_id, id),
  unique (id),
  constraint feedback_state_known
    check (state in ('received', 'fire_failed', 'working', 'pushed', 'deploying',
      'needs_mac_build', 'building', 'merged', 'no_change', 'failed'))
);

create index if not exists feedback_by_person
  on feedback (person_id, made_at desc, id desc);

create table if not exists mac_release (
  id boolean primary key default true,
  state text not null default 'idle',
  requested_at timestamptz,
  last_version text,
  commits jsonb not null default '[]',
  polled_at timestamptz,
  failure text,
  updated_at timestamptz not null default now(),
  constraint mac_release_one check (id),
  constraint mac_release_state_known
    check (state in ('idle', 'requested', 'releasing', 'released', 'failed'))
);

insert into mac_release default values on conflict do nothing;
