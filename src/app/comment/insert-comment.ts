import type { Json } from "../../seal";
import type { Store } from "../../store";
import { openRow } from "../../thread/open-row";
import { columns as rowColumns, type ThreadRow } from "../../thread/row";
import { columns, commentFix, resolution } from "./columns";
import { lineage } from "./delivery";
import { openComment } from "./open-comment";
import type { AppComment, CommentWrite, NewComment } from "./types";
import { writeComment } from "./write-comment";

type Written = AppComment & { row: (Omit<ThreadRow, "createdAt"> & { createdAt: string }) | null };

const ownerOf = `select person_id as "ownerId" from app where id = $1`;

const statement = `with ${lineage("$1")}, existing as (
    select ${columns}, ${resolution} from app_comment as c ${commentFix(true)}
    where c.app_id = $1 and c.id = $2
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
    returning ${columns}, c.resolved_at as "resolvedAt", c.fixed_in_version as "fixedInVersion",
      false as delivered
  ),
  notice as (
    insert into thread (person_id, seq, id, kind, body)
    select a.person_id, thread_next_seq(a.person_id), gen_random_uuid(), 'comment',
      jsonb_build_object('appId', a.id, 'title', a.title, 'commentId', c.id,
        'number', c.number, 'author', p.email, 'target', $7::jsonb, 'version', c.version)
    from added as c join app as a on a.id = c."appId" join person as p on p.id = c.author
    returning ${rowColumns}
  )
  select added.*, to_jsonb(notice) as row from added cross join notice
  union all
  select existing.*, null from existing where author = $3 and "parentId" is null`;

export async function insertComment(store: Store, input: NewComment): Promise<CommentWrite | null> {
  const [owner] = await store.query<{ ownerId: string }>(ownerOf, [input.appId]);

  if (!owner) return null;

  const seal = (value: unknown) => store.vault.seal(owner.ownerId, (value ?? null) as Json);

  const written = await writeComment<Written>(store.query, statement, [
    input.appId,
    input.id,
    input.author,
    await seal(input.text),
    JSON.stringify(await seal(input.target)),
    input.version,
    JSON.stringify(await seal(input.targetLabel)),
  ]);

  if (!written) return null;

  const { row, ...comment } = written;

  return {
    comment: await openComment(store, owner.ownerId, comment),
    row:
      row && (await openRow(store, owner.ownerId, { ...row, createdAt: new Date(row.createdAt) })),
  };
}
