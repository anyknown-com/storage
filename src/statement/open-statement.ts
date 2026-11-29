import type { Store } from "../store";
import type { StatementPattern, StoredStatement } from "./statement";

export async function openStatement(
  { vault }: Store,
  personId: string,
  stored: StoredStatement,
): Promise<StoredStatement> {
  return {
    ...stored,
    text: (await vault.open(personId, stored.text)) as string,
    patterns: (await vault.open(
      personId,
      stored.patterns as unknown as string,
    )) as StatementPattern[],
  };
}
