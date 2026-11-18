create table signal (
  person_id uuid not null references person(id),
  id uuid not null,
  kind text not null,                    -- time | mail | hook | watch
  title text not null,
  summary text not null,
  instruction text not null,
  spec jsonb not null,
  scope text not null,                   -- goal id or 'none'
  model jsonb,                           -- null = the person's model setting
  state text not null,                   -- on | paused | ended | deleted
  next_at timestamptz,                   -- next time fire, mail poll or watch check; null when not on
  retry_at timestamptz,
  cursor jsonb,                          -- mail: { historyId, seenAt }
  watch jsonb,                           -- { up, since, count, lastAt, status }
  failing jsonb,                         -- { reason, provider, since, fire }
  running jsonb,                         -- { runId, fires, at }
  handled_seq bigint not null default 0,
  hook_hash text unique,
  hook_secret bytea, hook_iv bytea, hook_key_id text,
  revision uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (person_id, id),
  constraint signal_kind_known check (kind in ('time', 'mail', 'hook', 'watch')),
  constraint signal_state_known check (state in ('on', 'paused', 'ended', 'deleted')),
  constraint signal_spec_of_kind check (spec->>'kind' = kind)
);

create index signal_next on signal (person_id, next_at) where state = 'on';

create index thread_report_signal on thread (person_id, (body->>'signalId'), seq desc) where kind = 'report';

-- { signal: id } for work a signal run made; null once the person takes it over
alter table item add column origin jsonb;
