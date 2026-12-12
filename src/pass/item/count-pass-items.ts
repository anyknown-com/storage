import type { Query } from "../../query";

const count = `select count(*)::int as n from pass_item where person_id = $1`;

export async function countPassItems(query: Query, personId: string): Promise<number> {
  const [{ n }] = await query<{ n: number }>(count, [personId]);

  return n;
}
