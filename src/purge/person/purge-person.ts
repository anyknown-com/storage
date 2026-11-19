import type { Query } from "../../query";
import { purgeStatement } from "./purge-statement";

const { sql, paramCount } = purgeStatement();

export async function purgePerson(query: Query, personId: string): Promise<void> {
  await query(
    sql,
    Array.from({ length: paramCount }, () => personId),
  );
}
