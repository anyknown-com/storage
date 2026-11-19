import type { Store } from "../store";

const statement = `update person set terms_version = $2, terms_at = now() where id = $1`;

export async function setTerms({ query }: Store, personId: string, version: string): Promise<void> {
  await query(statement, [personId, version]);
}
