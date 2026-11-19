alter table file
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
