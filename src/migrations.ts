/* oxlint-disable max-lines */
export const migrations = [
  {
    name: "0001_thread",
    sql: `create table person (
  id uuid primary key,
  email text not null unique,
  created_at timestamptz not null default now()
);

create table thread (
  person_id uuid not null references person(id),
  seq bigint not null,
  id uuid not null,
  kind text not null,          -- 'input' | 'response'
  item_id uuid,                -- null in this slice; the item tag later
  run_id uuid,
  model text,
  body jsonb not null,
  created_at timestamptz not null default now(),
  primary key (person_id, seq),
  unique (person_id, id)
);
`,
  },
  {
    name: "0002_auth",
    sql: `-- Better Auth 1.7.25 default schema from "auth generate" (kysely, postgres); email OTP and Google add no columns.
create table "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create table "session" (
  "id" text not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create table "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null
);

create table "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create index "session_userId_idx" on "session" ("userId");

create index "account_userId_idx" on "account" ("userId");

create index "verification_identifier_idx" on "verification" ("identifier");
`,
  },
  {
    name: "0003_outline",
    sql: `create table item (
  person_id uuid not null references person(id),
  id uuid not null,
  parent_id uuid,
  goal boolean not null default false,
  title text not null,
  done_definition text,
  owner text not null,                 -- 'ai' | 'person'
  state text not null,                 -- 'todo' | 'doing' | 'done' | 'dropped'
  priority text not null,              -- 'high' | 'normal' | 'low'
  start_date text check (start_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?$'),
  due_date text check (due_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?$'),
  expire_date text check (expire_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?$'),
  said text[] not null default '{}',   -- names of the fields whose value the person stated
  rank text collate "C" not null,      -- order among siblings
  seq bigint not null,                 -- thread seq of the newest outline row of this item
  state_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (person_id, id),
  foreign key (person_id, parent_id) references item (person_id, id),
  foreign key (person_id, seq) references thread (person_id, seq),
  check (not goal or parent_id is null)
);

create index item_parent on item (person_id, parent_id, rank);

create index thread_item on thread (person_id, item_id, seq) where item_id is not null;

alter table thread add foreign key (person_id, item_id) references item (person_id, id);
`,
  },
  {
    name: "0004_setting",
    sql: `create table setting (
  person_id uuid not null references person(id),
  name text not null,
  value jsonb,
  version integer not null,
  updated_at timestamptz not null default now(),
  primary key (person_id, name)
);
`,
  },
  {
    name: "0005_thread_kind",
    sql: `create index thread_kind on thread (person_id, kind, seq);
`,
  },
  {
    name: "0006_connection",
    sql: `create table connection (
  person_id uuid not null references person(id),
  provider text not null,
  method text not null,
  secret bytea not null,
  iv bytea not null,
  key_id text not null,
  revision uuid not null,
  hint text not null,
  state text not null,
  models jsonb not null,
  checked_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (person_id, provider)
);
`,
  },
  {
    name: "0007_file",
    sql: `create table file (
  person_id uuid not null references person(id),
  id uuid not null,
  name text not null,
  key text not null,
  media_type text not null,
  size integer not null check (size > 0 and size <= 20971520),
  width integer,
  height integer,
  input_seq bigint,
  created_at timestamptz not null default now(),
  primary key (person_id, id),
  foreign key (person_id, input_seq) references thread (person_id, seq),
  check ((width is null) = (height is null))
);

create index file_sent on file (person_id, input_seq desc, id) where input_seq is not null;
`,
  },
  {
    name: "0008_workspace",
    sql: `create table workspace (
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
`,
  },
  {
    name: "0010_memory",
    sql: `create table memory (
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
`,
  },
  {
    name: "0011_signal",
    sql: `create table signal (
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
`,
  },
  {
    name: "0012_app",
    sql: `create table app (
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
`,
  },
  {
    name: "0013_voice_use",
    sql: `create table voice_use (
  person_id uuid not null references person(id),
  day date not null,
  kind text not null,
  amount integer not null,
  primary key (person_id, day, kind),
  constraint voice_use_kind_known check (kind in ('openai', 'nova', 'polish')),
  constraint voice_use_amount_not_negative check (amount >= 0)
);
`,
  },
  {
    name: "0015_release",
    sql: `-- owner = person id, or 'platform' for the global ceiling; day = UTC date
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
`,
  },
  {
    name: "0019_pass",
    sql: `create table pass_item (
  person_id uuid not null references person (id) on delete cascade,
  id uuid not null,
  revision integer not null,
  key_id text not null,
  iv bytea not null,
  card bytea not null,
  name_key bytea not null,
  created_at timestamptz not null default now(),
  used_at timestamptz,
  primary key (person_id, id),
  constraint pass_item_name_unique unique (person_id, name_key)
);

create table pass_value (
  person_id uuid not null references person (id) on delete cascade,
  item_id uuid not null,
  field text not null,
  key_id text not null,
  iv bytea not null,
  sealed bytea not null,
  primary key (person_id, item_id, field),
  foreign key (person_id, item_id) references pass_item (person_id, id) on delete cascade
);

create table pass_use (
  person_id uuid not null references person (id) on delete cascade,
  goal_id uuid not null,
  action_id uuid not null,
  item_id uuid not null,
  revision integer not null,
  field text not null,
  kind text not null,
  arguments jsonb not null,
  state text not null default 'proposed',
  with_item_id uuid,
  with_revision integer,
  with_field text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  ended_at timestamptz,
  outcome jsonb,
  primary key (person_id, goal_id, action_id),
  foreign key (person_id, item_id) references pass_item (person_id, id) on delete cascade,
  foreign key (person_id, with_item_id) references pass_item (person_id, id) on delete cascade,
  constraint pass_use_kind_known check (kind in ('auth', 'provision')),
  constraint pass_use_state_known check (
    state in ('proposed', 'approved', 'sending', 'done', 'refused', 'failed', 'unknown')
  ),
  constraint pass_use_with_for_provision check (
    (kind = 'provision') = (with_item_id is not null)
    and (with_item_id is null) = (with_revision is null)
    and (with_item_id is null) = (with_field is null)
  )
);

create table pass_grant (
  person_id uuid not null references person (id) on delete cascade,
  id uuid not null default gen_random_uuid() unique,
  goal_id uuid not null,
  item_id uuid not null,
  revision integer not null,
  field text not null,
  kind text not null,
  recipient jsonb not null,
  unresolved boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (person_id, goal_id, item_id, revision, field, kind, recipient),
  foreign key (person_id, item_id) references pass_item (person_id, id) on delete cascade,
  constraint pass_grant_kind_known check (kind in ('auth', 'provision'))
);

create function pass_person_open(person uuid) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform 1 from person where id = pass_person_open.person and deleting_at is null for share; if not found
  then raise exception 'pass_person_closed'; end if; end
$$;

revoke execute on function pass_person_open(uuid) from public;
`,
  },
  {
    name: "0020_app_slug_hold",
    sql: `create table app_slug_hold (
  slug text primary key,
  person_id uuid not null references person(id),
  held_until timestamptz not null
);

alter table app_report add column app_id uuid;
`,
  },
  {
    name: "0021_app_version_shared_at",
    sql: `alter table app_version add column shared_at timestamptz;

update app_version as v set shared_at = now()
from app as a where a.id = v.app_id and a.shared_version = v.version;
`,
  },
  {
    name: "0022_person_key",
    sql: `create table person_key (
  person_id uuid not null,
  n integer not null,
  wrapped bytea not null,
  iv bytea not null,
  ring_key_id text not null,
  created_at timestamptz not null default now(),
  primary key (person_id, n),
  constraint person_key_n_positive check (n >= 1)
);
`,
  },
  {
    name: "0023_file_markers",
    sql: `alter table file
  add column purged_at timestamptz,
  add column lost_at timestamptz,
  add column lost_reported_at timestamptz,
  alter column name drop not null,
  alter column key drop not null,
  alter column media_type drop not null,
  alter column size drop not null,
  add constraint file_purged_empty check (case when purged_at is null
    then name is not null and key is not null and media_type is not null and size is not null
    else name is null and key is null and media_type is null and size is null and width is null end),
  add constraint file_reported_lost check (lost_reported_at is null or lost_at is not null);

create index file_lost_unreported on file (person_id) where lost_at is not null and lost_reported_at is null;
`,
  },
  {
    name: "0024_sweep_state",
    sql: `create table sweep_state (
  name text primary key,
  cursor text,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
`,
  },
  {
    name: "0025_auth_rows_unreadable",
    sql: `update "account" set "accessToken" = null, "refreshToken" = null, "idToken" = null;

delete from "verification" where "identifier" like 'sign-in-otp-%' or "identifier" like 'one-time-token:%';
`,
  },
  {
    name: "0026_app_comment_text_sealed",
    sql: `alter table app_comment drop constraint app_comment_text_check;
`,
  },
  {
    name: "0027_app_slug_hold_outlives_person",
    sql: `alter table app_slug_hold drop constraint app_slug_hold_person_id_fkey;
`,
  },
  {
    name: "0028_thread_seq_floor",
    sql: `alter table person add column seq_floor bigint not null default 0;

update person set seq_floor = coalesce((select max(seq) from thread where person_id = person.id), 0);

create function thread_next_seq(person_id uuid, n integer default 1) returns bigint
language sql
as $$
  update person set seq_floor = seq_floor + $2 where id = $1 returning seq_floor - $2 + 1
$$;
`,
  },
  {
    name: "0029_purge_epoch",
    sql: `alter table person add column purge_epoch bigint not null default 0;

alter table person add column search_epoch uuid not null default gen_random_uuid();
`,
  },
  {
    name: "0030_search_snapshot",
    sql: `create table search_snapshot (
  person_id uuid not null references person (id) on delete cascade,
  key text,
  to_seq bigint not null,
  fingerprint text not null,
  search_epoch uuid not null,
  units bigint not null,
  rows integer not null,
  size bigint,
  staged_at timestamptz not null default now(),
  state text not null,
  unique (person_id, key),
  constraint search_snapshot_state_known check (state in ('staged', 'live', 'retired', 'lost', 'over')),
  constraint search_snapshot_key_unless_over check ((key is null) = (state = 'over')),
  constraint search_snapshot_size_unless_over check ((size is null) = (state = 'over')),
  constraint search_snapshot_one_current exclude using btree (person_id with =)
    where (state in ('live', 'over')) deferrable
);
`,
  },
  {
    name: "0031_pending_bytes_upload_id",
    sql: `alter table pending_bytes add column upload_id text;
`,
  },
  {
    name: "0032_search_over_purge_epoch",
    sql: `alter table search_snapshot add column purge_epoch bigint;

alter table search_snapshot add constraint search_snapshot_purge_epoch_only_over
  check (purge_epoch is null or state = 'over');
`,
  },
  {
    name: "0033_connection_no_secret",
    sql: `alter table connection alter column secret drop not null;

alter table connection alter column iv drop not null;

alter table connection alter column key_id drop not null;

alter table connection add constraint connection_no_secret_only_claude_subscription
  check (
    (secret is not null and iv is not null and key_id is not null)
    or (secret is null and iv is null and key_id is null
      and provider = 'claude' and method = 'subscription')
  );
`,
  },
  {
    name: "0034_connection_paths",
    sql: `alter table connection add column cloud boolean not null default true;

alter table connection add column mac boolean not null default false;

alter table connection add constraint connection_mac_only_claude_subscription
  check (not mac or (provider = 'claude' and method = 'subscription'));
`,
  },
  {
    name: "0035_person_importing",
    sql: `alter table person add column importing boolean not null default false;
`,
  },
  {
    name: "0036_device",
    sql: `create table device (
  person_id uuid not null references person(id),
  id uuid not null,
  name text not null,
  platform text not null,
  exec boolean not null default false,
  secret_hash text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (person_id, id),
  constraint device_platform_known check (platform in ('mac', 'windows', 'linux'))
);

create table environment (
  person_id uuid not null references person(id),
  scope text not null,
  target text not null,
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  primary key (person_id, scope)
);

insert into environment (person_id, scope, target)
  select person_id, scope, 'cloud' from workspace
  on conflict (person_id, scope) do nothing;
`,
  },
  {
    name: "0037_statement",
    sql: `create table statement (
  person_id uuid not null references person(id),
  id uuid not null,
  text text not null,
  reading jsonb not null,
  patterns jsonb not null,
  created_at timestamptz not null default now(),
  primary key (person_id, id)
);
`,
  },
  {
    name: "0038_thread_no_permission",
    sql: `delete from thread where kind = 'permission';
`,
  },
  {
    name: "0039_thread_subscription",
    sql: `create table thread_subscription (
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
`,
  },
  {
    name: "0040_import_budget",
    sql: `alter table person add column import_budget bigint;

create table import_object (
  person_id uuid not null references person(id),
  key text not null,
  bytes bigint not null,
  primary key (person_id, key)
);
`,
  },
  {
    name: "0041_long_use_indexes",
    sql: `create index if not exists thread_answer_target on thread (person_id, (body->>'target')) where kind = 'answer';

create index if not exists thread_input_question on thread (person_id, (body->>'question'))
  where kind = 'input' and body->>'question' is not null;

create index if not exists file_live_key on file ((key collate "C")) where lost_at is null and not purge_pending;
`,
  },
  {
    name: "0042_history_archive",
    sql: `create table if not exists history_archive (
  person_id uuid not null references person (id) on delete cascade,
  epoch bigint not null,
  id text collate "C" not null,
  at_ms bigint not null,
  kind text not null,
  line jsonb,
  primary key (person_id, epoch, id)
);

create index if not exists history_archive_browse on history_archive (person_id, epoch, at_ms desc, id desc);

create table if not exists history_member (
  person_id uuid not null references person (id) on delete cascade,
  epoch bigint not null,
  id text collate "C" not null,
  ordinal bigint not null,
  entry_id text not null,
  primary key (person_id, epoch, id, ordinal),
  unique (person_id, epoch, id, entry_id),
  foreign key (person_id, epoch, id) references history_archive (person_id, epoch, id) on delete cascade
);
`,
  },
  {
    name: "0043_orphan_seen",
    sql: `create table if not exists orphan_seen (key text collate "C" primary key, etag text not null, seen_at timestamptz not null);

create index if not exists orphan_seen_at on orphan_seen (seen_at);
`,
  },
  {
    name: "0044_thread_run",
    sql: `create index if not exists thread_run on thread (person_id, run_id, seq) where run_id is not null;
`,
  },
  {
    name: "0045_sub_thread",
    sql: `create table if not exists sub_thread (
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
`,
  },
  {
    name: "0046_memory_cite_category",
    sql: `alter table memory add column if not exists cite boolean not null default true;

alter table memory add column if not exists category text;

alter table memory drop constraint if exists memory_category_known;

alter table memory
  add constraint memory_category_known
  check (category in ('preference', 'work-rule', 'habit'));
`,
  },
  {
    name: "0047_note",
    sql: `create table if not exists note (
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
`,
  },
  {
    name: "0048_signal_runs",
    sql: `alter table signal add column if not exists execution_mode text not null default 'sub_agent';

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
`,
  },
  {
    name: "0049_pass_fill",
    sql: `alter table pass_item add column if not exists ai_login_policy text not null default 'self_only';

alter table pass_item drop constraint if exists pass_item_ai_login_policy_known;

alter table pass_item
  add constraint pass_item_ai_login_policy_known
  check (ai_login_policy in ('self_only', 'ask', 'auto_fill'));

alter table pass_use drop constraint if exists pass_use_kind_known;

alter table pass_use
  add constraint pass_use_kind_known
  check (kind in ('auth', 'provision', 'fill'));

alter table pass_grant drop constraint if exists pass_grant_kind_known;

alter table pass_grant
  add constraint pass_grant_kind_known
  check (kind in ('auth', 'provision', 'fill'));
`,
  },
  {
    name: "0050_move_functions",
    sql: `create function move_adopt_person(signed_in uuid, local_id uuid, budget bigint) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare stored jsonb; owned record; has boolean; begin
  select to_jsonb(p) into stored from person p where p.id = signed_in for update; if not found
  then return null; end if; if signed_in = local_id and (stored->>'importing')::boolean
  then update person set import_budget = budget where id = signed_in; return stored; end if
  ; for owned in select c.relname, a.attname from pg_attribute a join pg_class c on c.oid = a.attrelid
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not a.attisdropped
      and c.relname <> 'person_key'
      and (a.attname = 'person_id' or (c.relname, a.attname) in (('usage', 'owner'), ('app_comment', 'author')))
  loop execute format('select exists (select from %I where %I::text = $1::text)', owned.relname, owned.attname)
    into has using signed_in; if has then return null; end if; end loop
  ; delete from person_key where person_id = signed_in; delete from person where id = signed_in; return stored; end
$$;

revoke execute on function move_adopt_person(uuid, uuid, bigint) from public;

create function move_person_importing(person uuid) returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select importing from person where id = move_person_importing.person for share
$$;

revoke execute on function move_person_importing(uuid) from public;
`,
  },
  {
    name: "0051_feedback",
    sql: `create table if not exists feedback (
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
`,
  },
  {
    name: "0052_feedback_pulls",
    sql: `alter table feedback add column if not exists pulls jsonb not null default '[]';
`,
  },
  {
    name: "0053_feedback_ready",
    sql: `alter table feedback drop constraint if exists feedback_state_known;

alter table feedback add constraint feedback_state_known
  check (state in ('received', 'fire_failed', 'working', 'ready', 'merge_requested', 'merging',
    'pushed', 'deploying', 'needs_mac_build', 'building', 'merged', 'no_change', 'failed'));
`,
  },
  {
    name: "0054_pass_device_key",
    sql: `create table pass_device_key (
  person_id uuid not null references person (id) on delete cascade,
  key_id text not null,
  public_key bytea not null,
  name text not null,
  made_at timestamptz not null default now(),
  primary key (person_id, key_id),
  constraint pass_device_key_raw_p256 check (length(public_key) = 65 and get_byte(public_key, 0) = 4)
);

create table pass_recovery (
  person_id uuid primary key references person (id) on delete cascade,
  code_hash bytea not null,
  made_at timestamptz not null default now()
);
`,
  },
  {
    name: "0055_feedback_deploy",
    sql: `update feedback set state = 'ready' where state = 'merge_requested';

update feedback set state = 'merged' where state in ('pushed', 'deploying');

alter table feedback drop constraint if exists feedback_state_known;

alter table feedback add constraint feedback_state_known
  check (state in ('received', 'fire_failed', 'working', 'ready', 'merging', 'needs_mac_build',
    'building', 'merged', 'no_change', 'failed'));

create table if not exists server_deploy (
  id boolean primary key default true,
  state text not null default 'idle',
  requested_at timestamptz,
  deployed text,
  run_url text,
  commits jsonb not null default '[]',
  failure text,
  updated_at timestamptz not null default now(),
  constraint server_deploy_one check (id),
  constraint server_deploy_state_known
    check (state in ('idle', 'requested', 'deploying', 'deployed', 'failed'))
);

insert into server_deploy default values on conflict do nothing;
`,
  },
  {
    name: "0056_app_comment_fixed_in_version",
    sql: `alter table app_comment add column if not exists fixed_in_version integer
  check (fixed_in_version is null or (fixed_in_version > 0 and resolved_at is not null));
`,
  },
  {
    name: "0057_note_trash",
    sql: `alter table note add column if not exists trashed_at timestamptz;

create index if not exists note_trash_expiry
  on note (trashed_at, person_id, id) where trashed_at is not null;
`,
  },
  {
    name: "0058_app_comment_fix_history",
    sql: `alter table app_comment add column if not exists prior_fix_versions integer[] not null default '{}';
`,
  },
  {
    name: "0059_browser_saved",
    sql: `create table browser_saved_profile (
  person_id uuid not null references person(id),
  id uuid not null,
  rev bigint not null default 0
    check (rev between 0 and 9007199254740991),
  primary key (person_id, id)
);

create table browser_saved_item (
  person_id uuid not null,
  profile_id uuid not null,
  id uuid not null,
  kind text not null check (kind in ('folder', 'bookmark', 'pin')),
  parent_id uuid,
  rank integer not null check (rank >= 0),
  rev bigint not null check (rev between 1 and 9007199254740991),
  payload text,
  deleted_at timestamptz,
  primary key (person_id, profile_id, id),
  foreign key (person_id, profile_id)
    references browser_saved_profile(person_id, id) on delete cascade,
  foreign key (person_id, profile_id, parent_id)
    references browser_saved_item(person_id, profile_id, id),
  check (parent_id is null or (kind <> 'pin' and parent_id <> id)),
  check ((deleted_at is null) = (payload is not null)),
  check (deleted_at is null or parent_id is null)
);

create index browser_saved_delta
  on browser_saved_item (person_id, profile_id, rev, id);
create index browser_saved_children
  on browser_saved_item (person_id, profile_id, parent_id, rank, id)
  where deleted_at is null;

create table browser_saved_op (
  person_id uuid not null,
  profile_id uuid not null,
  op_id uuid not null,
  request_digest text not null,
  rev bigint not null check (rev between 0 and 9007199254740991),
  result text not null check (result in ('applied', 'stale', 'invalid')),
  primary key (person_id, profile_id, op_id),
  foreign key (person_id, profile_id)
    references browser_saved_profile(person_id, id) on delete cascade
);
`,
  },
  {
    name: "0060_note_save_receipt",
    sql: `create table if not exists note_save_receipt (
  person_id uuid not null,
  note_id uuid not null,
  operation_id uuid not null,
  base_rev uuid not null,
  result_rev uuid not null,
  request_seal text not null,
  made_at timestamptz not null default now(),
  primary key (person_id, note_id, operation_id),
  foreign key (person_id, note_id)
    references note(person_id, id) on delete cascade
);

create index if not exists note_save_receipt_age
  on note_save_receipt (person_id, note_id, made_at desc, operation_id desc);
`,
  },
  {
    name: "0061_passkey_vault",
    sql: `create table passkey_vault (
  person_id uuid primary key references person(id) on delete cascade,
  account_scope text not null check (octet_length(account_scope) between 1 and 2048),
  root_device_id uuid not null,
  key_epoch bigint not null check (key_epoch between 1 and 9007199254740991)
);

create table passkey_device (
  person_id uuid not null references passkey_vault(person_id) on delete cascade,
  device_id uuid not null,
  signing_key bytea not null check (length(signing_key) = 65 and get_byte(signing_key, 0) = 4),
  wrapping_key bytea not null check (length(wrapping_key) = 65 and get_byte(wrapping_key, 0) = 4),
  wrapping_proof bytea not null check (length(wrapping_proof) = 64),
  issuer_id uuid,
  join_authorization bytea check (length(join_authorization) between 1 and 4096),
  joined_epoch bigint check (joined_epoch between 1 and 9007199254740991),
  vouched_by_issuer bytea check (length(vouched_by_issuer) = 64),
  vouches_for_issuer bytea check (length(vouches_for_issuer) = 64),
  revoked_at timestamptz,
  primary key (person_id, device_id),
  unique (person_id, signing_key),
  unique (person_id, wrapping_key),
  foreign key (person_id, issuer_id) references passkey_device(person_id, device_id),
  check (signing_key <> wrapping_key),
  check (issuer_id <> device_id),
  check (num_nulls(issuer_id, join_authorization, joined_epoch, vouched_by_issuer, vouches_for_issuer) in (0, 5))
);

create unique index passkey_device_one_root on passkey_device(person_id) where issuer_id is null;

alter table passkey_vault add foreign key (person_id, root_device_id)
  references passkey_device(person_id, device_id) deferrable initially deferred;

create table passkey_record (
  person_id uuid not null references passkey_vault(person_id) on delete cascade,
  record_id uuid not null,
  revision bigint not null check (revision between 1 and 9007199254740991),
  key_epoch bigint not null check (key_epoch between 1 and 9007199254740991),
  writer_id uuid not null,
  envelope bytea check (length(envelope) between 1 and 4096),
  tombstone boolean not null check (tombstone = (envelope is null)),
  signature bytea not null check (length(signature) = 64),
  primary key (person_id, record_id),
  foreign key (person_id, writer_id) references passkey_device(person_id, device_id)
);

create table passkey_rotation (
  person_id uuid not null references passkey_vault(person_id) on delete cascade,
  key_epoch bigint not null check (key_epoch between 2 and 9007199254740991),
  issuer_id uuid not null,
  revoked uuid[] not null
    check (cardinality(revoked) between 1 and 99 and array_position(revoked, null) is null),
  devices bytea not null check (length(devices) between 279 and 27621 and length(devices) % 279 = 0),
  tag bytea not null check (length(tag) = 32),
  signature bytea not null check (length(signature) = 64),
  created_at timestamptz not null default now(),
  primary key (person_id, key_epoch),
  foreign key (person_id, issuer_id) references passkey_device(person_id, device_id)
);
`,
  },
  {
    name: "0062_run_checkpoint",
    sql: `create table if not exists run_checkpoint (
  person_id uuid not null references person(id) on delete cascade,
  epoch bigint not null check (epoch >= 0),
  sub_thread_id uuid,
  task_id text not null,
  seq bigint not null check (seq >= 0),
  version integer not null default 1 check (version > 0),
  claimed boolean not null default false,
  body text,
  updated_at timestamptz not null default now(),
  unique nulls not distinct (person_id, epoch, sub_thread_id, task_id, seq),
  foreign key (person_id, sub_thread_id) references sub_thread(person_id, id) on delete cascade
);

create index if not exists run_checkpoint_live
  on run_checkpoint (person_id, epoch, updated_at) where body is not null;

create or replace function erase_run_checkpoints() returns trigger
language plpgsql set search_path = pg_catalog, public
as $$ begin delete from public.run_checkpoint where person_id = new.id and epoch <> new.purge_epoch; return new; end; $$;

create or replace trigger erase_old_run_checkpoints after update of purge_epoch on person
  for each row when (old.purge_epoch <> new.purge_epoch)
  execute function erase_run_checkpoints();
`,
  },
  {
    name: "0063_apns_device",
    sql: `create table apns_device (
  token text primary key,
  person_id uuid not null references person(id),
  bundle text not null,
  created_at timestamptz not null default now()
);

create index apns_device_person on apns_device (person_id);
`,
  },
  {
    name: "0064_passkey_device_name",
    sql: `alter table passkey_device add column name text;
`,
  },
];
