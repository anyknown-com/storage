import type { MemoryAction } from "../memory";

export function memoryBody(action: MemoryAction, memory: string, noScope: string): string {
  return `jsonb_build_object('action', '${action}', 'memoryId', ${memory}.id,
      'title', ${memory}.title, 'when', ${memory}."when", 'read', ${memory}.read, 'by', $5::text,
      'source', ${memory}.source, 'scope', coalesce((select jsonb_build_object('id', s.id, 'title', s.title)
        from item as s where s.person_id = $1 and s.id = ${memory}."scopeId"), to_jsonb(${noScope}::text)))
    || case when ${memory}.agreed then '{"agreed": true}'::jsonb else '{}'::jsonb end`;
}
