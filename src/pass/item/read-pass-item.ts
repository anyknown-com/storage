import type { Query } from "../../query";
import { columns } from "./columns";
import { storedPassItem } from "./stored-pass-item";
import type { PassItemRow, StoredPassItem } from "./types";

const select = `select ${columns} from pass_item where person_id = $1 and id = $2`;

export async function readPassItem(
  query: Query,
  personId: string,
  itemId: string,
): Promise<StoredPassItem | null> {
  const [row] = await query<PassItemRow>(select, [personId, itemId]);

  return row ? storedPassItem(row) : null;
}
