import type { Query } from "../../query";
import { ann } from "../apply-signal/fixture";

export async function insertInputs(query: Query, count: number) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, m.seq + n, gen_random_uuid(), 'input', jsonb_build_object('text', 'hi')
     from (select coalesce(max(seq), 0) as seq from thread where person_id = $1) as m,
       generate_series(1, $2::int) as n`,
    [ann, count],
  );
}
