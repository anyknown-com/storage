import type { Query } from "../../query";
import { columns, type ThreadRow } from "../../thread/row";

export type ThreadMentions = { count: number; rows: ThreadRow[] };

const where = `where person_id = $1 and kind in ('input', 'response', 'result')
    and exists (select 1 from unnest($2::text[]) as t(term)
      where position(lower(t.term) in lower(coalesce(body->>'text', ''))) > 0)`;

const count = `select count(*)::int as count from thread ${where}`;

const rows = `select ${columns} from thread ${where} order by seq desc limit $3`;

export async function searchThread(
  query: Query,
  personId: string,
  terms: string[],
  limit: number,
): Promise<ThreadMentions> {
  const [[total], newest] = await Promise.all([
    query<{ count: number }>(count, [personId, terms]),
    query<ThreadRow>(rows, [personId, terms, limit]),
  ]);

  return { count: total?.count ?? 0, rows: newest };
}
