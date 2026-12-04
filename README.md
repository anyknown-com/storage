# @anyknown/storage

Postgres migrations and thread functions over a one-function `Query` port. It has no database driver.

Run `pnpm install`, then `pnpm test` (PGlite in memory) and `pnpm check` (typecheck, lint, format).

Run `pnpm test:postgres` to exercise the file-loss and account-purge race in both orders. The suite starts a disposable PostgreSQL server on a private Unix socket and checks that PostgreSQL observes the competing connection waiting on the lock. Install the PostgreSQL server tools and make `pg_config` available, or set `PGBIN` to the directory containing `initdb`, `postgres` and `pg_ctl`.
