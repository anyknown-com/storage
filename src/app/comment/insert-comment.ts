import type { Query } from "../../query";
import { columns as rowColumns, type ThreadRow } from "../../thread/row";
import { columns } from "./columns";
import type { AppComment, CommentWrite, NewComment } from "./types";
import { writeComment } from "./write-comment";

type Written = AppComment & { row: (Omit<ThreadRow, "createdAt"> & { createdAt: string }) | null };

const statement = `with existing as (
    select ${columns} from app_comment as c where c.app_id = $1 and c.id = $2
  ),
  added as (
    insert into app_comment as c (app_id, id, number, author, text, target, version)
    select a.id, $2,
      (select coalesce(max(number), 0) + 1 from app_comment where app_id = a.id),
      p.id, $4, $5::jsonb, $6
    from app as a cross join person as p
    where a.id = $1 and p.id = $3 and a.person_id <> p.id and not a.purge_pending
      and not exists (select 1 from existing)
      and (select count(*) from app_comment where app_id = a.id and author = p.id
        and parent_id is null and created_at >= date_trunc('day', now(), 'UTC')) < 50
    returning ${columns}
  ),
  notice as (
    insert into thread (person_id, seq, id, kind, body)
    select a.person_id,
      (select coalesce(max(seq), 0) + 1 from thread where person_id = a.person_id),
      gen_random_uuid(), 'comment', jsonb_build_object('appId', a.id, 'title', a.title,
        'commentId', c.id, 'number', c.number, 'author', p.email, 'target', $7::jsonb,
        'version', c.version)
    from added as c join app as a on a.id = c."appId" join person as p on p.id = c.author
    returning ${rowColumns}
  )
  select added.*, to_jsonb(notice) as row from added cross join notice
  union all
  select existing.*, null from existing where author = $3 and "parentId" is null`;

export async function insertComment(query: Query, input: NewComment): Promise<CommentWrite | null> {
  const written = await writeComment<Written>(query, statement, [
    input.appId,
    input.id,
    input.author,
    input.text,
    JSON.stringify(input.target ?? null),
    input.version,
    JSON.stringify(input.targetLabel ?? null),
  ]);

  if (!written) return null;

  const { row, ...comment } = written;

  return { comment, row: row && { ...row, createdAt: new Date(row.createdAt) } };
}
