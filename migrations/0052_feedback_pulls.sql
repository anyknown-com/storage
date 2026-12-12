alter table feedback add column if not exists pulls jsonb not null default '[]';
