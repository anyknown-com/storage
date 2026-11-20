alter table search_snapshot add column purge_epoch bigint;

alter table search_snapshot add constraint search_snapshot_purge_epoch_only_over
  check (purge_epoch is null or state = 'over');
