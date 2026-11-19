import type { Query } from "../../query";
import { withPersonLock } from "../lock/with-person-lock";
import { purgeStatement } from "./purge-statement";
import { UnreportedLossError } from "./unreported-loss-error";

const { sql, paramCount } = purgeStatement();

export async function purgePerson(query: Query, personId: string): Promise<void> {
  const params = Array.from({ length: paramCount }, () => personId);

  const [{ held }] = await withPersonLock(query, personId, () =>
    query<{ held: boolean }>(sql, params),
  );

  if (held) throw new UnreportedLossError(personId);
}
