import { NotAChunkError } from "../../seal";
import type { Store } from "../../store";
import type { SearchChunk } from "./types";

const rowCap = 10_000;

const sliceChunks = 64;

type StoredChunk = Omit<SearchChunk, "text"> & { token: string };

// The loop passes at = Number.MAX_SAFE_INTEGER for "past this row"; least keeps it and at + 1 in int.
const select = `with recursive walk as (
    select $2::int as seq, null::text as kind, null::timestamptz as "createdAt",
      least($3::bigint, 2147483646)::int as at,
      null::int as "of", null::text as token, 0::bigint as reach, 0 as n,
      (select count(*)::int from thread
        where person_id = $1 and seq = $2 and ($4::int is null or seq <= $4)
          and kind in ('input', 'response', 'result')
          and jsonb_typeof(body -> 'text') = 'array') as rows
    union all
    select next.seq, next.kind, next."createdAt", next.at, next."of", next.token,
      walk.reach + octet_length(next.token), walk.n + 1, walk.rows + (next.seq <> walk.seq)::int
    from walk
    cross join lateral (
      select row.seq::int as seq, row.kind, row.created_at as "createdAt", place.at,
        jsonb_array_length(chunks.text)::int as "of", chunks.text ->> place.at as token
      from thread as row
      cross join lateral (select row.body -> 'text' as text offset 0) as chunks
      cross join lateral (
        select case when row.seq = walk.seq then walk.at + 1 else 0 end as at
      ) as place
      where row.person_id = $1 and row.seq >= walk.seq and ($4::int is null or row.seq <= $4)
        and row.kind in ('input', 'response', 'result')
        and jsonb_typeof(chunks.text) = 'array' and place.at < jsonb_array_length(chunks.text)
      order by row.seq limit 1
    ) as next
    where (walk.n = 0 or walk.reach + octet_length(next.token) <= $5)
      and walk.rows + (next.seq <> walk.seq)::int <= $6
  )
  select seq, kind, "createdAt", at, "of", token from walk where n > 0 order by seq, at`;

async function openChunk(
  store: Store,
  personId: string,
  { token, ...chunk }: StoredChunk,
): Promise<SearchChunk> {
  const opened = await store.vault.open(personId, token).catch((cause: unknown) => {
    throw new Error(`thread row ${chunk.seq} of person ${personId} does not open`, { cause });
  });

  if (!Array.isArray(opened) || opened.length !== 3) throw new NotAChunkError();

  const [at, of, text] = opened;

  if (at !== chunk.at || of !== chunk.of || typeof text !== "string") throw new NotAChunkError();

  return { ...chunk, text };
}

export async function readSearchTexts(
  store: Store,
  personId: string,
  after: Pick<SearchChunk, "seq" | "at">,
  untilSeq: number | null,
  bytes: number,
): Promise<SearchChunk[]> {
  const chunks = await store.query<StoredChunk>(select, [
    personId,
    after.seq,
    after.at,
    untilSeq,
    bytes,
    rowCap,
  ]);

  const opened: SearchChunk[] = [];

  for (let at = 0; at < chunks.length; at += sliceChunks) {
    const slice = chunks.slice(at, at + sliceChunks);

    opened.push(...(await Promise.all(slice.map((chunk) => openChunk(store, personId, chunk)))));
  }

  return opened;
}
