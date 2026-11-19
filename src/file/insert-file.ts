import type { Store } from "../store";
import { columns, type FileInsert, type NewFile, type StoredFile } from "./file";
import { openFile } from "./open-file";

const insert = `with intent as (
    delete from pending_bytes where person_id = $1 and key = $4 returning key
  )
  insert into file (person_id, id, name, key, media_type, size, width, height)
  select $1, $2::uuid, $3, key, $5, $6::integer, $7::integer, $8::integer from intent
  on conflict (person_id, id) do nothing
  returning ${columns}`;

const select = `select ${columns}, purge_pending as "purgePending" from file
  where person_id = $1 and id = $2`;

type KnownFile = StoredFile & { purgePending: boolean };

export async function insertFile(store: Store, file: NewFile): Promise<FileInsert> {
  const params = [
    file.personId,
    file.id,
    await store.vault.seal(file.personId, file.name),
    file.key,
    file.mediaType,
    file.size,
    file.width,
    file.height,
  ];

  const [inserted] = await store.query<StoredFile>(insert, params);

  if (inserted) return { answer: "won", file: await openFile(store, file.personId, inserted) };

  const [known] = await store.query<KnownFile>(select, [file.personId, file.id]);

  if (!known) return { answer: "no-intent" };
  if (known.purgePending) return { answer: "gone" };

  const { purgePending: _, ...stored } = known;
  const answer = stored.key === file.key ? "won" : "lost";

  return { answer, file: await openFile(store, file.personId, stored) };
}
