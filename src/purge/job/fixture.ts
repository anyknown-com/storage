import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import type { Query } from "../../query";
import type { NewPurgeJob } from "./purge-job";

export const ann = "00000000-0000-0000-0000-000000000001";

export const file = "00000000-0000-0000-0000-0000000000f1";

export const empty = { keys: [], prefixes: [], appIds: [], workspaceScopes: [], authUserIds: [] };

export const fileJob = (id: string): NewPurgeJob => ({
  personId: ann,
  id,
  what: "file",
  target: file,
  inventory: { ...empty, keys: [`${ann}/${file}/attempt-1`] },
});

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);
  await query(
    `insert into file (person_id, id, name, key, media_type, size)
    values ($1, $2, 'a.txt', $3, 'text/plain', 1)`,
    [ann, file, `${ann}/${file}/attempt-1`],
  );

  return query;
}

export async function purgePending(query: Query, table: string, id: string): Promise<boolean> {
  const [row] = await query<{ purgePending: boolean }>(
    `select purge_pending as "purgePending" from ${table} where id = $1`,
    [id],
  );

  return row.purgePending;
}
