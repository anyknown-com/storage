alter table connection add column cloud boolean not null default true;

alter table connection add column mac boolean not null default false;

alter table connection add constraint connection_mac_only_claude_subscription
  check (not mac or (provider = 'claude' and method = 'subscription'));
