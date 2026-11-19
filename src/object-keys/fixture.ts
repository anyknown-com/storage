import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";

export const ann = "00000000-0000-0000-0000-000000000001";

export const file = "00000000-0000-0000-0000-0000000000f1";

export const app = "00000000-0000-0000-0000-0000000000a1";

export const action = "00000000-0000-0000-0000-0000000000c1";

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return query;
}

export async function addThreadRow(query: Query, kind: string, body: unknown): Promise<string> {
  const [row] = await query<{ id: string }>(
    `insert into thread (person_id, seq, id, kind, body)
    select $1, coalesce(max(seq), 0) + 1, gen_random_uuid(), $2, $3 from thread where person_id = $1
    returning id`,
    [ann, kind, JSON.stringify(body)],
  );

  return row!.id;
}
