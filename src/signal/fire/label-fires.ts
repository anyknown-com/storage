import type { Store } from "../../store";
import { openRow } from "../../thread/open-row";
import { columns, type ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";
import { json } from "./json";

export type FireLabel = { id: string; topics: string[] };

const select = `select ${columns} from thread
  where person_id = $1 and id = any($2::uuid[]) and kind = 'fire'`;

// topics live in the sealed rest, so the body is sealed again; a body that changed since the read keeps its own
const update = `update thread as t set body = l.value->'body'
  from jsonb_array_elements($2::jsonb) as l(value)
  where t.person_id = $1 and t.id = (l.value->>'id')::uuid and t.body = l.value->'read'`;

export async function labelFires(store: Store, personId: string, labels: FireLabel[]) {
  if (labels.length === 0) return;

  const topicsById = new Map(labels.map(({ id, topics }) => [id, topics]));
  const rows = await store.query<ThreadRow>(select, [personId, [...topicsById.keys()]]);

  const written = await Promise.all(
    rows.map(async (row) => {
      const { body } = await openRow(store, personId, row);

      if ((body as { topics?: unknown }).topics !== undefined) return [];

      const topics = topicsById.get(row.id);
      const sealed = await sealBody(store, personId, "fire", { ...(body as object), topics });

      return [{ id: row.id, read: row.body, body: sealed }];
    }),
  );

  const patches = written.flat();

  if (patches.length > 0) await store.query(update, [personId, json(patches)]);
}
