import type { Query } from "../query";

const statement = `update person set terms_version = $2, terms_at = now() where id = $1`;

export async function setTerms(query: Query, personId: string, version: string): Promise<void> {
  await query(statement, [personId, version]);
}
