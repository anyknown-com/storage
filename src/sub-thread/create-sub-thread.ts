import type { Store } from "../store";
import { openSubThread } from "./open-sub-thread";
import { columns, type NewSubThread, type StoredSubThread } from "./sub-thread";

const insert = `insert into sub_thread
    (person_id, id, title, kind, parent_seq, signal_id, tab_group_id, model, revision)
  values ($1, $2, $3, $4, $5, $6, $7, $8, gen_random_uuid())
  returning ${columns}`;

export async function createSubThread(
  store: Store,
  { personId, id, title, kind, parentSeq, signalId, tabGroupId, model }: NewSubThread,
): Promise<StoredSubThread> {
  const params = [
    personId,
    id,
    await store.vault.seal(personId, title),
    kind ?? "chat",
    parentSeq ?? null,
    signalId ?? null,
    tabGroupId ?? null,
    model ? JSON.stringify(model) : null,
  ];

  const [stored] = await store.query<StoredSubThread>(insert, params);

  return openSubThread(store, personId, stored);
}
