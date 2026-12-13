alter table app_comment add column if not exists fixed_in_version integer
  check (fixed_in_version is null or (fixed_in_version > 0 and resolved_at is not null));
