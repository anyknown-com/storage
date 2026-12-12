update feedback set state = 'ready' where state = 'merge_requested';

update feedback set state = 'merged' where state in ('pushed', 'deploying');

alter table feedback drop constraint if exists feedback_state_known;

alter table feedback add constraint feedback_state_known
  check (state in ('received', 'fire_failed', 'working', 'ready', 'merging', 'needs_mac_build',
    'building', 'merged', 'no_change', 'failed'));

create table if not exists server_deploy (
  id boolean primary key default true,
  state text not null default 'idle',
  requested_at timestamptz,
  deployed text,
  run_url text,
  commits jsonb not null default '[]',
  failure text,
  updated_at timestamptz not null default now(),
  constraint server_deploy_one check (id),
  constraint server_deploy_state_known
    check (state in ('idle', 'requested', 'deploying', 'deployed', 'failed'))
);

insert into server_deploy default values on conflict do nothing;
