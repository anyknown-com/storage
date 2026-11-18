import { columns as rowColumns } from "../../thread/row";
import { columns } from "../signal";

export const next = "(select coalesce(max(seq), 0) + 1 from thread where person_id = $1)";

export function withReplay(ctes: string, written: string, late = "null::jsonb"): string {
  return `with known as (
    select ${rowColumns} from thread where person_id = $1 and id = $2
  ),
  ${ctes}
  ${written}
  union all
  select k.*, to_jsonb(s) as signal, ${late} as late from known as k
  join lateral (select ${columns} from signal
    where person_id = $1 and id = (k.body->>'signalId')::uuid) as s on true`;
}
