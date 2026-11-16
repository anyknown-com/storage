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
];
