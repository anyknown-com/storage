import { columns as rowColumns } from "../../thread/row";
import { columns } from "../memory";

export function withReplay(ctes: string, written: string): string {
  return `with known as (
    select ${rowColumns} from thread where person_id = $1 and id = $2
  ),
  ${ctes}
  ${written}
  union all
  select k.*, to_jsonb(m) as memory from known as k
  join lateral (select ${columns} from memory
    where person_id = $1 and id = (k.body->>'memoryId')::uuid) as m on true`;
}
