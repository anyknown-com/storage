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
];
