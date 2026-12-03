create table if not exists history_archive (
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
