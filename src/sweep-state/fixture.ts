import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  return query;
}

export async function startedAt(query: Query, name: string): Promise<Date> {
  const [row] = await query<{ startedAt: Date }>(
    `select started_at as "startedAt" from sweep_state where name = $1`,
    [name],
  );

  return row!.startedAt;
}
