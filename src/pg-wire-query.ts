import type { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import type { Query } from "./query";

const { prepareValue } = (pg as unknown as { utils: { prepareValue(value: unknown): unknown } })
  .utils;

export function pgWireQuery(db: PGlite): Query {
  const serializers = Object.fromEntries(
    Object.entries(db.serializers).map(([oid, serialize]) => [
      oid,
      (value: unknown) => (typeof value === "string" ? value : serialize(value)),
    ]),
  );

  return async <Row>(sql: string, params: unknown[] = []) =>
    (await db.query<Row>(sql, params.map(prepareValue), { serializers })).rows;
}
