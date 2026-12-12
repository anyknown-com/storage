create table pass_device_key (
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
