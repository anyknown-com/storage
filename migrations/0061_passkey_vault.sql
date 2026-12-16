create table passkey_vault (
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
