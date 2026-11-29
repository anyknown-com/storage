create table thread_subscription (
  person_id uuid not null references person(id),
  id text not null,
  owner text not null,
  filter jsonb not null,
  delivery text not null,
  cursor bigint not null,
  lim integer not null,
  state text not null,
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (person_id, id),
  constraint thread_subscription_delivery_known check (delivery in ('inject', 'spawn'))
);
