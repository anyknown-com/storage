import { inTransaction } from "../move/in-transaction";
import type { Json } from "../seal";
import { writeSetting } from "../setting/write-setting";
import type { Store } from "../store";
import type { ArchiveDelta } from "./types";

export const viewCapBytes = 96 * 1024;

export class ViewTooLargeError extends Error {
  constructor(bytes: number) {
    super(`view:main is ${bytes} bytes of JSON, over the ${viewCapBytes} byte cap`);
    this.name = "ViewTooLargeError";
  }
}

const lockLive = `select 1 from person where id = $1 and purge_epoch = $2 and deleting_at is null for update`;

const eraseOlder = `delete from history_archive where person_id = $1 and epoch < $2`;

const upsertHeader = `insert into history_archive (person_id, epoch, id, at_ms, kind, line)
  values ($1, $2, $3, $4, $5, $6::jsonb)
  on conflict (person_id, epoch, id) do update set kind = excluded.kind, line = coalesce(excluded.line, history_archive.line)`;

const appendMembers = `insert into history_member (person_id, epoch, id, ordinal, entry_id)
  select $1, $2, $3, last.ordinal + row_number() over (order by m.position), m.entry_id
  from jsonb_array_elements_text($4::jsonb) with ordinality as m(entry_id, position)
  cross join (select coalesce(max(ordinal), -1) as ordinal from history_member
    where person_id = $1 and epoch = $2 and id = $3) as last
  where not exists (select from history_member
    where person_id = $1 and epoch = $2 and id = $3 and entry_id = m.entry_id)`;

const bytesOf = (value: Json) => new TextEncoder().encode(JSON.stringify(value)).byteLength;

async function sealLine(store: Store, personId: string, line: Json | null) {
  if (line === null) return null;

  return JSON.stringify(await store.vault.seal(personId, line));
}

export async function commitHistory(
  store: Store,
  personId: string,
  expectedEpoch: number,
  baseVersion: number,
  nextView: Json,
  deltas: ArchiveDelta[],
): Promise<boolean> {
  const bytes = bytesOf(nextView);

  if (bytes > viewCapBytes) throw new ViewTooLargeError(bytes);

  const lines = await Promise.all(deltas.map(({ line }) => sealLine(store, personId, line)));

  return inTransaction(store.query, async () => {
    const [live] = await store.query(lockLive, [personId, expectedEpoch]);

    if (live === undefined) return false;

    // a purge statement that waited on our lock cannot see rows we committed under the old epoch
    await store.query(eraseOlder, [personId, expectedEpoch]);

    const view = await writeSetting(store, {
      personId,
      name: "view:main",
      base: baseVersion,
      value: nextView,
    });

    if (view === null) return false;

    for (const [index, { id, atMs, kind, members }] of deltas.entries()) {
      await store.query(upsertHeader, [personId, expectedEpoch, id, atMs, kind, lines[index]]);
      await store.query(appendMembers, [personId, expectedEpoch, id, JSON.stringify(members)]);
    }

    return true;
  });
}
