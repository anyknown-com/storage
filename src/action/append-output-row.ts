import type { Store } from "../store";
import { lostSeqRace } from "../thread/lost-seq-race";
import { openRow } from "../thread/open-row";
import { columns, type NewThreadRow, type ThreadRow } from "../thread/row";
import { sealBody } from "../thread/seal-body";
import type { ActionBody } from "./action";

export type NewOutputRow = Omit<NewThreadRow, "kind" | "body"> & {
  body: ActionBody & { outputKey: string };
};

const insert = `with intent as (
    delete from pending_bytes where person_id = $1 and key = $5 returning key
  ),
  inserted as (
    insert into thread (person_id, seq, id, kind, item_id, run_id, body)
    select $1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1), $2, 'action',
      $3, $4, $6::jsonb
    from intent
    on conflict (person_id, id) do nothing
    returning ${columns}
  )
  select * from inserted
  union all
  select ${columns} from thread where person_id = $1 and id = $2`;

export async function appendOutputRow(store: Store, row: NewOutputRow): Promise<ThreadRow | null> {
  const params = [
    row.personId,
    row.id,
    row.itemId ?? null,
    row.runId ?? null,
    row.body.outputKey,
    JSON.stringify(await sealBody(store, row.personId, "action", row.body)),
  ];

  const [stored] = await store.query<ThreadRow>(insert, params).catch((error: unknown) => {
    if (lostSeqRace(error)) return store.query<ThreadRow>(insert, params);

    throw error;
  });

  return stored ? openRow(store, row.personId, stored) : null;
}
