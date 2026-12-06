create table if not exists sub_thread (
  person_id uuid not null references person(id),
  id uuid not null,
  title text not null,
  kind text not null default 'chat',
  state text not null default 'open',
  parent_seq bigint,
  signal_id uuid,
  tab_group_id text,
  model jsonb,
  last_seq bigint not null default 0,
  revision uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  primary key (person_id, id),
  constraint sub_thread_kind_known check (kind in ('chat', 'signal', 'task')),
  constraint sub_thread_state_known check (state in ('open', 'archived'))
);

create index if not exists sub_thread_list
  on sub_thread (person_id, state, updated_at desc, id);

create index if not exists sub_thread_tab_group
  on sub_thread (person_id, tab_group_id) where tab_group_id is not null;

alter table thread add column if not exists sub_thread_id uuid;

alter table thread drop constraint if exists thread_sub_thread_fk;

alter table thread
  add constraint thread_sub_thread_fk
  foreign key (person_id, sub_thread_id) references sub_thread (person_id, id);

create index if not exists thread_sub_thread
  on thread (person_id, sub_thread_id, seq) where sub_thread_id is not null;

create index if not exists thread_main_seq
  on thread (person_id, seq desc) where sub_thread_id is null;

create table if not exists sub_agent_run (
  person_id uuid not null references person(id),
  id uuid not null,
  parent_sub_thread_id uuid,
  parent_run_id uuid,
  signal_id uuid,
  title text not null,
  prompt text not null,
  status text not null,
  summary text,
  model text,
  provider text,
  actions int not null default 0,
  input_tokens int,
  output_tokens int,
  error text,
  result_seq bigint,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  primary key (person_id, id),
  foreign key (person_id, parent_sub_thread_id) references sub_thread (person_id, id),
  constraint sub_agent_run_status_known
    check (status in ('running', 'done', 'error', 'stopped', 'timeout'))
);

create index if not exists sub_agent_run_parent
  on sub_agent_run (person_id, parent_sub_thread_id, started_at desc);

create index if not exists sub_agent_run_signal
  on sub_agent_run (person_id, signal_id, started_at desc) where signal_id is not null;

create index if not exists sub_agent_run_live
  on sub_agent_run (person_id, started_at desc) where status = 'running';
