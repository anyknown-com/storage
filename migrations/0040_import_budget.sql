alter table person add column import_budget bigint;

create table import_object (
  person_id uuid not null references person(id),
  key text not null,
  bytes bigint not null,
  primary key (person_id, key)
);
