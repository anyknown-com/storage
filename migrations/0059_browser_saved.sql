create table browser_saved_profile (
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
