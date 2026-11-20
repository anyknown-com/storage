import type { Query } from "../query";
import { columns, type SearchSnapshot } from "./search-snapshot";

const select = `select ${columns} from search_snapshot
  where person_id = $1 and state in ('live', 'over')`;

export async function readSearchSnapshot(
  query: Query,
  personId: string,
): Promise<SearchSnapshot | null> {
  const [row] = await query<SearchSnapshot>(select, [personId]);

  return row ?? null;
}
