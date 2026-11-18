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
];
