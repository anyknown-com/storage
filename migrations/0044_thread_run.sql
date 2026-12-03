create index if not exists thread_run on thread (person_id, run_id, seq) where run_id is not null;
