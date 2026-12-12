alter table feedback drop constraint if exists feedback_state_known;

alter table feedback add constraint feedback_state_known
  check (state in ('received', 'fire_failed', 'working', 'ready', 'merge_requested', 'merging',
    'pushed', 'deploying', 'needs_mac_build', 'building', 'merged', 'no_change', 'failed'));
