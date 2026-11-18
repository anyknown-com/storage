import type { Query } from "../query";
import { columns, type ThreadRow } from "./row";

const select = `select ${columns} from thread where person_id = $1 and id = $2`;

export async function readRow(
  query: Query,
  personId: string,
  id: string,
): Promise<ThreadRow | null> {
  const [row] = await query<ThreadRow>(select, [personId, id]);

  return row ?? null;
}
