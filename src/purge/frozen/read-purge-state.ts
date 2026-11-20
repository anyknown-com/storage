import type { Store } from "../../store";
import { frozenSeqs } from "./frozen-seqs";

export type PurgeState = { frozenSeqs: number[]; purgeEpoch: number; searchEpoch: string };

const select = `select
    coalesce((select jsonb_agg(f.seq order by f.seq) from (${frozenSeqs}) as f), '[]') as "frozenSeqs",
    purge_epoch::int as "purgeEpoch", search_epoch as "searchEpoch"
  from person where id = $1`;

export async function readPurgeState(store: Store, personId: string): Promise<PurgeState> {
  const [state] = await store.query<PurgeState>(select, [personId]);

  return state;
}
