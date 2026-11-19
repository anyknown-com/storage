import type { Query } from "../../query";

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

export async function removedBy(query: Query, purge: () => Promise<void>): Promise<string[]> {
  const before = await everyRow(query);

  await purge();

  const after = new Set(await everyRow(query));

  return before
    .filter((row) => !after.has(row))
    .map((row) => row.slice(0, row.indexOf(" ")))
    .toSorted();
}

export async function holding(query: Query, text: string): Promise<string[]> {
  return (await everyRow(query)).filter((row) => row.includes(text));
}

export async function append(query: Query, personId: string, kind: string, body: object) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, coalesce(max(seq), 0) + 1, gen_random_uuid(), $2, $3::jsonb
     from thread where person_id = $1`,
    [personId, kind, JSON.stringify(body)],
  );
}
