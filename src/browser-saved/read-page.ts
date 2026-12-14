import type { Store } from "../store";
import { columns, openRow, type SealedRow } from "./row";
import type { BrowserSavedPage } from "./types";

const limit = 64;

const select = `with head as (
   select s.rev as fence from person p
   join browser_saved_profile s on s.person_id = p.id and s.id = $2
   where p.id = $1 and p.deleting_at is null
 )
 select head.fence::float8 as fence, page.*
 from head left join lateral (
   select ${columns} from browser_saved_item
   where person_id = $1 and profile_id = $2 and rev > $3 and rev <= head.fence
     and ($7::bigint is null or head.fence = $7)
     and ($4::bigint is null or (rev, id) > ($4::bigint, $5::uuid))
   order by rev, id limit $6
 ) page on true
 order by page.rev, page.id`;

type Cursor = { through: number; rev: number; id: string };

export async function readBrowserSavedPage(
  { query, vault }: Store,
  personId: string,
  profile: string,
  after: number,
  cursor?: Cursor,
): Promise<BrowserSavedPage | null | undefined> {
  if (cursor && (cursor.rev <= after || cursor.rev > cursor.through)) return null;

  const records = await query<{ fence: number } & (SealedRow | { id: null })>(select, [
    personId,
    profile,
    after,
    cursor ? cursor.rev : null,
    cursor ? cursor.id : null,
    limit + 1,
    cursor ? cursor.through : null,
  ]);

  const head = records.at(0);

  if (!head) return undefined;
  if (head.fence < after || (cursor && cursor.through !== head.fence)) return null;

  const rows = [];

  for (const { fence: _fence, ...row } of records.slice(0, limit)) {
    if (row.id !== null) rows.push(await openRow(vault, personId, row));
  }

  const end = rows.at(-1);

  return {
    profile,
    after,
    rev: head.fence,
    rows,
    next: end && records.length > limit ? { rev: end.rev, id: end.id } : null,
  };
}
