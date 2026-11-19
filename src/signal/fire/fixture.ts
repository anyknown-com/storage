import type { Store } from "../../store";
import { ann } from "../apply-signal/fixture";

export async function insertInputs({ query, vault }: Store, count: number) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, m.seq + n, gen_random_uuid(), 'input', jsonb_build_object('text', $3::text)
     from (select coalesce(max(seq), 0) as seq from thread where person_id = $1) as m,
       generate_series(1, $2::int) as n`,
    [ann, count, await vault.seal(ann, "hi")],
  );
}
