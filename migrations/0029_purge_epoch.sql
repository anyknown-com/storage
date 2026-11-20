alter table person add column purge_epoch bigint not null default 0;

alter table person add column search_epoch uuid not null default gen_random_uuid();
