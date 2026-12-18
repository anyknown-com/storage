create table apns_device (
  token text primary key,
  person_id uuid not null references person(id),
  bundle text not null,
  created_at timestamptz not null default now()
);

create index apns_device_person on apns_device (person_id);
