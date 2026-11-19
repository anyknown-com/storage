import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";

export const ann = "00000000-0000-0000-0000-000000000001";

export const cap = 1_000_000;

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return query;
}

export async function pending(query: Query): Promise<{ key: string; bytes: number }[]> {
  return query(
    "select key, bytes::float8 as bytes from pending_bytes where person_id = $1 order by key",
    [ann],
  );
}
