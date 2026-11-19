create table voice_use (
  person_id uuid not null references person(id),
  day date not null,
  kind text not null,
  amount integer not null,
  primary key (person_id, day, kind),
  constraint voice_use_kind_known check (kind in ('openai', 'nova', 'polish')),
  constraint voice_use_amount_not_negative check (amount >= 0)
);
