import type { Query } from "../../query";
import { lostSeqRace } from "../../thread/lost-seq-race";

export async function writeComment<Row>(
  query: Query,
  statement: string,
  params: unknown[],
): Promise<Row | null> {
  const [row] = await query<Row>(statement, params).catch((error: unknown) => {
    if (
      lostSeqRace(error) ||
      (error instanceof Error && /app_comment_(pkey|app_id_number_key)/.test(error.message))
    ) {
      return query<Row>(statement, params);
    }

    throw error;
  });

  return row ?? null;
}
