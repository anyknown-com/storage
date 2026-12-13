alter table app_comment add column if not exists prior_fix_versions integer[] not null default '{}';
