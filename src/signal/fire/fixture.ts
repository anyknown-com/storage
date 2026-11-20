import type { Store } from "../../store";
import { ann } from "../apply-signal/fixture";

export async function insertInputs({ query, vault }: Store, count: number) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, m.seq + n, gen_random_uuid(), 'input', jsonb_build_object('text', $3::text)
     from (select thread_next_seq($1, $2::int) as seq) as m, generate_series(0, $2::int - 1) as n`,
    [ann, count, await vault.seal(ann, "hi")],
  );
}
