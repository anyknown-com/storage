import { frozenSeqs } from "../purge/frozen/frozen-seqs";
import { apartPathsOf, NotAChunkError, sealInventory } from "../seal";
import type { Store } from "../store";
import type { ChunkKey } from "./chunked-body";
import type { ThreadKind } from "./row";

export type RowText = { seq: number; key: ChunkKey; at: number; of: number; text: string };

type StoredPart = { kind: ThreadKind; token: string | null; parts: number | null };

// least keeps an at such as Number.MAX_SAFE_INTEGER in int; it is past the end of any array.
const select = `select kind, body -> $3::text ->> least($4::bigint, 2147483647)::int as token,
    case when jsonb_typeof(body -> $3::text) = 'array'
      then jsonb_array_length(body -> $3::text) end::int as parts
  from thread where person_id = $1 and seq = $2 and seq not in (${frozenSeqs})`;

export async function readTextChunk(
  store: Store,
  personId: string,
  seq: number,
  key: ChunkKey,
  at: number,
): Promise<RowText | null> {
  if (!Number.isInteger(at) || at < 0) throw new Error(`no chunk ${at} of thread row ${seq}`);

  const [stored] = await store.query<StoredPart>(select, [personId, seq, key, at]);

  if (!stored) return null;

  if (!apartPathsOf(sealInventory.thread.body, stored.kind).includes(key))
    throw new Error(`${key} of a ${stored.kind} row is not sealed apart`);

  if (stored.token === null || stored.parts === null)
    throw new Error(`no chunk ${at} of ${key} in thread row ${seq}`);

  const opened = await store.vault.open(personId, stored.token).catch((cause: unknown) => {
    throw new Error(`thread row ${seq} of person ${personId} does not open`, { cause });
  });

  if (!Array.isArray(opened) || opened.length !== 3) throw new NotAChunkError();

  const [chunkAt, of, text] = opened;

  if (chunkAt !== at || of !== stored.parts || typeof text !== "string") throw new NotAChunkError();

  return { seq, key, at, of, text };
}
