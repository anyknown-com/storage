import type { ItemState } from "../../item/item";
import type { Query } from "../../query";

export type ScopeNode = {
  id: string;
  parentId: string | null;
  title: string;
  state: ItemState;
  goal: boolean;
};

const select = `with recursive shown (item_id, parent_id) as (
    select id, parent_id from item
    where person_id = $1
      and (state in ('todo', 'doing')
        or id = $2::uuid
        or id in (select scope_id from memory where person_id = $1 and not purge_pending))
    union
    select p.id, p.parent_id from item as p join shown as s on p.id = s.parent_id
    where p.person_id = $1
  )
  select item.id, item.parent_id as "parentId", item.title, item.state, item.goal
  from shown join item on item.person_id = $1 and item.id = shown.item_id
  order by item.seq, item.id`;

export function readScopeTree(
  query: Query,
  personId: string,
  itemId: string | null,
): Promise<ScopeNode[]> {
  return query<ScopeNode>(select, [personId, itemId]);
}
