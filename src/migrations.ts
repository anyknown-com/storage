// Copy of migrations/*.sql so a Worker bundle needs no file reads; a test keeps them equal.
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
];
