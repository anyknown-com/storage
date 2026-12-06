alter table signal add column if not exists execution_mode text not null default 'sub_agent';

alter table signal add column if not exists permission_mode text not null default 'auto';

alter table signal drop constraint if exists signal_execution_mode_known;

alter table signal
  add constraint signal_execution_mode_known
  check (execution_mode in ('sub_thread', 'sub_agent'));

alter table signal drop constraint if exists signal_permission_mode_known;

alter table signal
  add constraint signal_permission_mode_known
  check (permission_mode in ('auto', 'ask'));

create table if not exists signal_runs (
  person_id uuid not null references person(id),
  id uuid not null,
  signal_id uuid not null,
  execution_mode text not null,
  status text not null,
  trigger_cause text not null,
  fire_count integer not null default 1,
  sub_thread_id uuid,
  sub_agent_run_id uuid,
  report_seq bigint,
  model text,
  summary text,
  error jsonb,
  actions integer not null default 0,
  duration_ms integer,
  input_tokens integer,
  output_tokens integer,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  primary key (person_id, id),
  foreign key (person_id, signal_id) references signal (person_id, id),
  constraint signal_runs_execution_mode_known
    check (execution_mode in ('sub_thread', 'sub_agent')),
  constraint signal_runs_status_known
    check (status in ('running', 'ok', 'quiet', 'error', 'timeout', 'stopped', 'interrupted')),
  constraint signal_runs_trigger_cause_known
    check (trigger_cause in ('time', 'mail', 'hook', 'watch', 'now', 'catch-up')),
  constraint signal_runs_fire_count_positive check (fire_count >= 1),
  constraint signal_runs_actions_non_negative check (actions >= 0)
);

create index if not exists signal_runs_by_signal
  on signal_runs (person_id, signal_id, started_at desc, id desc);

create index if not exists signal_runs_running
  on signal_runs (person_id, started_at desc) where status = 'running';
