import type { Query } from "../../query";
import type { Store } from "../../store";
import { openRow } from "../../thread/open-row";
import { columns, type ThreadKind, type ThreadRow } from "../../thread/row";
import { sealBody } from "../../thread/seal-body";

async function everyRow(query: Query): Promise<string[]> {
  const tables = await query<{ name: string }>(
    `select table_name as name from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`,
  );

  const rows = await Promise.all(
    tables.map(({ name }) =>
      query<{ row: string }>(`select $1::text || ' ' || t::text as row from "${name}" as t`, [
        name,
      ]),
    ),
  );

  return rows.flat().map(({ row }) => row);
}

async function openedThread(store: Store): Promise<string[]> {
  const rows = await store.query<ThreadRow>(`select ${columns} from thread`);
  const opened = await Promise.all(rows.map((row) => openRow(store, row.personId, row)));

  return opened.map(({ body }) => `thread ${JSON.stringify(body)}`);
}

export async function removedBy(query: Query, purge: () => Promise<void>): Promise<string[]> {
  const before = await everyRow(query);

  await purge();

  const after = new Set(await everyRow(query));

  return before
    .filter((row) => !after.has(row))
    .map((row) => row.slice(0, row.indexOf(" ")))
    .toSorted();
}

export async function holding(store: Store, text: string): Promise<string[]> {
  const rows = [...(await everyRow(store.query)), ...(await openedThread(store))];

  return rows.filter((row) => row.includes(text));
}

export async function append(
  store: Store,
  personId: string,
  kind: ThreadKind,
  body: object,
  id: string = crypto.randomUUID(),
): Promise<number> {
  const [{ seq }] = await store.query<{ seq: number }>(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, coalesce(max(seq), 0) + 1, $4::uuid, $2, $3::jsonb
     from thread where person_id = $1
     returning seq::int`,
    [personId, kind, JSON.stringify(await sealBody(store, personId, kind, body)), id],
  );

  return seq;
}
