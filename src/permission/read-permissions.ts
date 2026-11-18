import type { Query } from "../query";
import type { Permission } from "./permission";

const select = `select distinct on (body->>'scope', body->>'kind')
    body->>'scope' as scope, body->>'kind' as kind, body->>'level' as level
  from thread
  where person_id = $1 and kind = 'permission'
  order by body->>'scope', body->>'kind', seq desc`;

export function readPermissions(query: Query, personId: string): Promise<Permission[]> {
  return query<Permission>(select, [personId]);
}
