-- owner = person id, or 'platform' for the global ceiling; day = UTC date
create table usage (
  owner text not null,
  day date not null,
  kind text not null,
  amount bigint not null default 0,
  primary key (owner, day, kind),
  constraint usage_amount_not_negative check (amount >= 0)
);

create table pending_bytes (
  person_id uuid not null references person(id),
  key text not null,
  bytes bigint not null,
  made_at timestamptz not null default now(),
  primary key (person_id, key),
  constraint pending_bytes_positive check (bytes > 0)
);

create index pending_bytes_made on pending_bytes (made_at);

-- no foreign key to person: the account job row is deleted after the person rows
create table purge_job (
  person_id uuid not null,
  id uuid not null,
  what text not null,                    -- file | memory | signal | app | account
  target text not null,
  inventory jsonb not null,
  step integer not null default 0,
  state text not null default 'open',    -- open | done
  attempts integer not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (person_id, id),
  constraint purge_job_what_known check (what in ('file', 'memory', 'signal', 'app', 'account')),
  constraint purge_job_state_known check (state in ('open', 'done'))
);

create index purge_job_open on purge_job (updated_at) where state = 'open';

create table app_report (
  id uuid primary key,
  slug text not null,
  reason text not null,
  email text,
  ip_hash text not null,
  created_at timestamptz not null default now(),
  constraint app_report_reason_length check (length(reason) between 1 and 2000),
  constraint app_report_email_lower check (email = lower(email))
);

create index app_report_ip on app_report (ip_hash, created_at);

create table push_subscription (
  endpoint text primary key,
  person_id uuid not null references person(id),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create index push_subscription_person on push_subscription (person_id);

alter table person
  add column plan text not null default 'free' constraint person_plan_known check (plan in ('free', 'plus')),
  add column plan_until timestamptz,
  add column terms_version text,
  add column terms_at timestamptz,
  add column deleting_at timestamptz,
  add column auth_user_id text unique,
  add constraint person_terms_together check ((terms_version is null) = (terms_at is null));

alter table file add column purge_pending boolean not null default false;

alter table memory add column purge_pending boolean not null default false;

alter table signal add column purge_pending boolean not null default false;

alter table app
  add column purge_pending boolean not null default false,
  add column taken_down_at timestamptz,
  add column taken_down_reason text,
  add constraint app_taken_down_has_reason check ((taken_down_at is null) = (taken_down_reason is null));

alter table workspace
  add column bytes bigint not null default 0 constraint workspace_bytes_not_negative check (bytes >= 0);
