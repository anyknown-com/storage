alter table note add column if not exists trashed_at timestamptz;

create index if not exists note_trash_expiry
  on note (trashed_at, person_id, id) where trashed_at is not null;
