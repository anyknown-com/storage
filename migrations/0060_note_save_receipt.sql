create table if not exists note_save_receipt (
  person_id uuid not null,
  note_id uuid not null,
  operation_id uuid not null,
  base_rev uuid not null,
  result_rev uuid not null,
  request_seal text not null,
  made_at timestamptz not null default now(),
  primary key (person_id, note_id, operation_id),
  foreign key (person_id, note_id)
    references note(person_id, id) on delete cascade
);

create index if not exists note_save_receipt_age
  on note_save_receipt (person_id, note_id, made_at desc, operation_id desc);
