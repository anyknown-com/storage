import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  return query;
}
