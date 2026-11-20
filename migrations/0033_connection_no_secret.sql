alter table connection alter column secret drop not null;

alter table connection alter column iv drop not null;

alter table connection alter column key_id drop not null;

alter table connection add constraint connection_no_secret_only_claude_subscription
  check (
    (secret is not null and iv is not null and key_id is not null)
    or (secret is null and iv is null and key_id is null
      and provider = 'claude' and method = 'subscription')
  );
