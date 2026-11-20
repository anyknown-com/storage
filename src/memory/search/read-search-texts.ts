import { NotAChunkError } from "../../seal";
import type { Store } from "../../store";
import type { SearchChunk } from "./types";

const rowCap = 10_000;

const sliceChunks = 64;

type StoredChunk = Omit<SearchChunk, "text"> & { token: string };

const select = `select seq, kind, "createdAt", at, "of", token from (
    select *, sum(octet_length(token)) over (order by seq, at) as reach,
      row_number() over (order by seq, at) as n
    from (
      select next.seq::int as seq, next.kind, next.created_at as "createdAt",
        (chunk.at - 1)::int as at, jsonb_array_length(next.text)::int as "of", chunk.token
      from (
        select seq, kind, created_at, body -> 'text' as text
        from thread
        where person_id = $1 and seq >= $2 and ($4::int is null or seq <= $4)
          and kind in ('input', 'response', 'result')
          and jsonb_typeof(body -> 'text') = 'array'
        order by seq limit $6
      ) as next
      cross join lateral jsonb_array_elements_text(next.text) with ordinality as chunk(token, at)
      where (next.seq, chunk.at - 1) > ($2, $3)
    ) as chunks
  ) as page
  where reach <= $5 or n = 1
  order by seq, at`;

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
