create table pass_item (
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
