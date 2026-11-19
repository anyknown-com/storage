import type { Query } from "../../query";
import { columns } from "./columns";
import { storedPassItem } from "./stored-pass-item";
import type { PassItemRow, StoredPassItem } from "./types";

const select = `select ${columns} from pass_item where person_id = $1 order by created_at, id`;

export async function readPassItems(query: Query, personId: string): Promise<StoredPassItem[]> {
  const rows = await query<PassItemRow>(select, [personId]);

  return rows.map(storedPassItem);
}
