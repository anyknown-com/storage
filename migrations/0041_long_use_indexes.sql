create index if not exists thread_answer_target on thread (person_id, (body->>'target')) where kind = 'answer';

create index if not exists thread_input_question on thread (person_id, (body->>'question'))
  where kind = 'input' and body->>'question' is not null;

create index if not exists file_live_key on file ((key collate "C")) where lost_at is null and not purge_pending;
