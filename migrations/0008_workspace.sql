create table workspace (
  person_id uuid not null references person(id),
  scope text not null,
  backup jsonb,
  repo text,
  base_ref text,
  base_sha text,
  revision uuid not null,
  updated_at timestamptz not null default now(),
  primary key (person_id, scope)
);

create index thread_action on thread (person_id, (body->>'actionId'), seq desc) where kind = 'action';
