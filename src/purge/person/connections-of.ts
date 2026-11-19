import type { PGlite } from "@electric-sql/pglite";
import { pgWireQuery } from "../../pg-wire-query";
import type { Query } from "../../query";
import { gate } from "./gate";

export function connectionsOf(db: PGlite): () => Query {
  const query = pgWireQuery(db);
  let free: Promise<void> = Promise.resolve();

  const takeBackend = async () => {
    const before = free;
    const turn = gate();

    free = turn.passed;
    await before;

    return turn.open;
  };

  return () => {
    let transaction: (() => void) | undefined;

    return async <Row>(sql: string, params?: unknown[]) => {
      const give = transaction ?? (await takeBackend());

      try {
        return await query<Row>(sql, params);
      } finally {
        if (sql === "begin") transaction = give;
        else if (sql === "commit" || sql === "rollback") transaction = undefined;

        if (!transaction) give();
      }
    };
  };
}
