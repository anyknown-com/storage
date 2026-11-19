import type { Store } from "../store";
import type { Permission } from "./permission";

const select = `select distinct on (body->>'scope', body->>'kind')
    body->>'scope' as scope, body->>'kind' as kind, body->>'level' as level
  from thread
  where person_id = $1 and kind = 'permission'
  order by body->>'scope', body->>'kind', seq desc`;

export function readPermissions(store: Store, personId: string): Promise<Permission[]> {
  return store.query<Permission>(select, [personId]);
}
