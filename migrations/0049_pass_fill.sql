alter table pass_item add column if not exists ai_login_policy text not null default 'self_only';

alter table pass_item drop constraint if exists pass_item_ai_login_policy_known;

alter table pass_item
  add constraint pass_item_ai_login_policy_known
  check (ai_login_policy in ('self_only', 'ask', 'auto_fill'));

alter table pass_use drop constraint if exists pass_use_kind_known;

alter table pass_use
  add constraint pass_use_kind_known
  check (kind in ('auth', 'provision', 'fill'));

alter table pass_grant drop constraint if exists pass_grant_kind_known;

alter table pass_grant
  add constraint pass_grant_kind_known
  check (kind in ('auth', 'provision', 'fill'));
