import type { Query } from "../../query";

export type ExistingPerson = { id: string; deletingAt: Date | null };

const select = `select id, deleting_at as "deletingAt" from person where email = $1`;

export async function readPersonOf(query: Query, email: string): Promise<ExistingPerson | null> {
  const [person] = await query<ExistingPerson>(select, [email]);

  return person ?? null;
}
