create table item (
  person_id uuid not null references person(id),
  id uuid not null,
  parent_id uuid,
  goal boolean not null default false,
  title text not null,
  done_definition text,
  owner text not null,                 -- 'ai' | 'person'
  state text not null,                 -- 'todo' | 'doing' | 'done' | 'dropped'
  priority text not null,              -- 'high' | 'normal' | 'low'
  start_date text check (start_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?$'),
  due_date text check (due_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?$'),
  expire_date text check (expire_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}(T[0-9]{2}:[0-9]{2})?$'),
  said text[] not null default '{}',   -- names of the fields whose value the person stated
  rank text collate "C" not null,      -- order among siblings
  seq bigint not null,                 -- thread seq of the newest outline row of this item
  state_at timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (person_id, id),
  foreign key (person_id, parent_id) references item (person_id, id),
  foreign key (person_id, seq) references thread (person_id, seq),
  check (not goal or parent_id is null)
);

create index item_parent on item (person_id, parent_id, rank);

create index thread_item on thread (person_id, item_id, seq) where item_id is not null;

alter table thread add foreign key (person_id, item_id) references item (person_id, id);
