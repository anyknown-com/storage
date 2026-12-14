import type { Query } from "../../query";
import { columns } from "./columns";
import { storedPassItem } from "./stored-pass-item";
import type { PassItemRow, PassValue, StoredPassItem } from "./types";

const select = `with item as (
    select ${columns} from pass_item where person_id = $1 and id = $2 and revision = $3
  )
  select item.*, v.field, v.key_id as "valueKeyId", v.iv as "valueIv", v.sealed as "valueSealed"
  from item join pass_value v on v.person_id = $1 and v.item_id = item."itemId"
  where v.field = any($4::text[]) order by v.field`;

type Row = PassItemRow & {
  field: string;
  valueKeyId: string;
  valueIv: Uint8Array;
  valueSealed: Uint8Array;
};

export async function readPassItemWithValuesAtRevision(
  query: Query,
  personId: string,
  itemId: string,
  revision: number,
  fields: readonly string[],
): Promise<{ item: StoredPassItem; values: PassValue[] } | null> {
  const selected = [...new Set(fields)];

  if (selected.length === 0) return null;

  const rows = await query<Row>(select, [personId, itemId, revision, selected]);

  if (rows.length !== selected.length) return null;

  const values = rows.map(({ field, valueKeyId, valueIv, valueSealed }) => ({
    field,
    value: { keyId: valueKeyId, iv: valueIv, sealed: valueSealed },
  }));

  return { item: storedPassItem(rows[0]), values };
}
