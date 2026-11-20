import type { Store } from "../../store";
import { openRows } from "../../thread/open-rows";
import { columns, type ThreadRow } from "../../thread/row";

const rowCap = 10_000;

const select = `select ${columns} from (
    select *, sum(octet_length(body::text)) over (order by seq) as reach,
      row_number() over (order by seq) as at
    from (
      select person_id, seq, id, kind, item_id, run_id, model, created_at,
        case when body ? '~' then jsonb_build_object('~', body -> '~') else '{}'::jsonb end as body
      from thread
      where person_id = $1 and seq > $2 and ($3::int is null or seq <= $3)
        and kind in ('input', 'response', 'result')
      order by seq limit $5
    ) as next
  ) as page
  where reach <= $4 or at = 1
  order by seq`;

export async function readSearchTexts(
  store: Store,
  personId: string,
  afterSeq: number,
  untilSeq: number | null,
  bytes: number,
): Promise<ThreadRow[]> {
  const rows = await store.query<ThreadRow>(select, [personId, afterSeq, untilSeq, bytes, rowCap]);

  return openRows(store, personId, rows);
}
