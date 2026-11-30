import type { Store } from "../../store";
import { openRow } from "../../thread/open-row";
import { columns, type ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import { json } from "./json";

export type FireBodyChange = (id: string, body: Record<string, unknown>) => object | null;

const select = `select ${columns} from thread
  where person_id = $1 and id = any($2::uuid[]) and kind = 'fire'`;

// the open fields live in one sealed rest, so the whole body is sealed again; a body that changed since the read keeps its own
const update = `update thread as t set body = l.value->'body'
  from jsonb_array_elements($2::jsonb) as l(value)
  where t.person_id = $1 and t.id = (l.value->>'id')::uuid and t.body = l.value->'read'`;

export async function rewriteFires(
  store: Store,
  personId: string,
  ids: string[],
  change: FireBodyChange,
) {
  if (ids.length === 0) return;

  const rows = await store.query<ThreadRow>(select, [personId, ids]);

  const written = await Promise.all(
    rows.map(async (row) => {
      const { body } = await openRow(store, personId, row);
      const changed = change(row.id, body as Record<string, unknown>);

      if (changed === null) return [];

      const sealed = await sealBody(store, personId, "fire", changed);

      return [{ id: row.id, read: row.body, body: sealed }];
    }),
  );

  const patches = written.flat();

  if (patches.length > 0) await store.query(update, [personId, json(patches)]);
}
