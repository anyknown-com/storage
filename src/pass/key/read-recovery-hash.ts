import type { Query } from "../../query";

const select = `select code_hash as "codeHash" from pass_recovery where person_id = $1`;

export async function readRecoveryHash(query: Query, personId: string): Promise<Uint8Array | null> {
  const [row] = await query<{ codeHash: Uint8Array }>(select, [personId]);

  return row?.codeHash ?? null;
}
