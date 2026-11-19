import type { ItemState } from "../../item/item";
import type { Store } from "../../store";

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

export async function readScopeTree(
  { query, vault }: Store,
  personId: string,
  itemId: string | null,
): Promise<ScopeNode[]> {
  const nodes = await query<ScopeNode>(select, [personId, itemId]);

  return Promise.all(
    nodes.map(async (node) => ({
      ...node,
      title: (await vault.open(personId, node.title)) as string,
    })),
  );
}
