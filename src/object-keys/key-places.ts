import { uuid } from "./constants";
import type { KeyPlace } from "./types";

const holdsBlob = (manifest: string) =>
  `${manifest}->'files' @> jsonb_build_array(jsonb_build_object('key', k.key))`;

const isOpen = `not exists (select from thread as a where a.person_id = q.person_id
  and (a.kind = 'answer' and a.body->>'target' = q.id::text
    or a.kind = 'input' and a.body->>'question' = q.id::text))`;

const notEnded = `not exists (select from thread as e where e.person_id = t.person_id
  and e.kind = 'action' and e.body->>'actionId' = t.body->>'actionId'
  and e.body->>'state' not in ('pending', 'sending', 'waiting'))`;

export const keyPlaces = {
  file: {
    column: "file.key",
    names: `exists (select from file as f
      where f.person_id = k.first_id and f.id = k.second_id and f.key = k.key)`,
  },
  "file-derived": {
    column: "file.key",
    names: `cardinality(k.part) >= 3 and not (cardinality(k.part) = 3 and k.part[3] ~ '^${uuid}$')
      and exists (select from file as f
        where f.person_id = k.first_id and f.id = k.second_id and f.key is not null)`,
  },
  "app-version-blob": {
    column: "app_version.manifest",
    names: `k.part[1] = 'apps' and cardinality(k.part) = 4
      and exists (select from app_version as v
        where v.app_id = k.second_id and ${holdsBlob("v.manifest")})`,
  },
  "app-proposal-blob": {
    column: "thread.body",
    names: `k.part[1] = 'apps' and cardinality(k.part) = 4
      and exists (select from thread as q
        where q.kind = 'question' and q.body->'action'->>'tool' = 'app_publish'
          and q.body->'action'->'args'->>'app' = k.part[2]
          and ${holdsBlob("q.body->'action'->'args'->'manifest'")} and ${isOpen})`,
  },
  "search-snapshot": {
    column: "search_snapshot.key",
    names: `k.part[2] = 'search' and cardinality(k.part) = 3
      and exists (select from search_snapshot as s where s.person_id = k.first_id and s.key = k.key)`,
  },
  "feedback-shot": {
    column: "feedback.shot_key",
    names: `k.part[2] = 'feedback' and cardinality(k.part) = 4
      and exists (select from feedback as f where f.person_id = k.first_id and f.shot_key = k.key)`,
  },
  "workspace-backup": {
    column: "workspace.backup",
    names: `k.part[1] = 'workspaces'
      and exists (select from workspace as w
        where w.person_id = k.second_id and w.scope = k.part[3]
          and k.key = w.backup->>'key')`,
  },
  "action-output": {
    column: "thread.body",
    names: `k.part[1] = 'actions'
      and exists (select from thread as t
        where t.person_id = k.second_id and t.kind = 'action'
          and t.body->>'actionId' = k.part[3] and t.body->>'outputKey' = k.key)`,
  },
  "push-manifest": {
    column: "thread.body",
    names: `k.part[1] = 'actions'
      and (exists (select from thread as q
          where q.person_id = k.second_id and q.kind = 'question'
            and q.body->'action'->'args'->>'manifestKey' = k.key and ${isOpen})
        or exists (select from thread as t
          where t.person_id = k.second_id and t.kind = 'action'
            and t.body->'args'->>'manifestKey' = k.key and ${notEnded}))`,
  },
} as const satisfies Record<string, KeyPlace>;
