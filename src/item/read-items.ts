import type { Store } from "../store";
import { columns, type Item } from "./item";
import { openItem } from "./open-item";

export type SnapshotItem = Item & { done: number; total: number };

const select = `with recursive shown (item_id, parent_id, rank) as (
    select id, parent_id, rank from item
    where person_id = $1
      and (state in ('todo', 'doing') or state_at > $2::timestamptz - interval '7 days')
    union
    select p.id, p.parent_id, p.rank from item as p join shown as s on p.id = s.parent_id
    where p.person_id = $1
  ),
  placed (item_id, path) as (
    select item_id, array[rank, item_id::text] collate "C" from shown where parent_id is null
    union all
    select s.item_id, p.path || (array[s.rank, s.item_id::text] collate "C")
    from placed as p join shown as s on s.parent_id = p.item_id
  ),
  below (top, item_id, owner, state) as (
    select c.parent_id, c.id, c.owner, c.state from item as c join shown as s on c.parent_id = s.item_id
    where c.person_id = $1
    union
    select b.top, c.id, c.owner, c.state from below as b join item as c on c.parent_id = b.item_id
    where c.person_id = $1
  ),
  counted (top, done, total) as (
    select top, (count(*) filter (where state = 'done'))::int, count(*)::int from below
    where owner = 'ai' and state <> 'dropped'
    group by top
  )
  select ${columns}, coalesce(counted.done, 0) as done, coalesce(counted.total, 0) as total
  from placed join item on item.person_id = $1 and item.id = placed.item_id
  left join counted on counted.top = placed.item_id
  order by placed.path`;

export async function readItems(
  store: Store,
  personId: string,
  now: Date = new Date(),
): Promise<SnapshotItem[]> {
  const items = await store.query<SnapshotItem>(select, [personId, now]);

  return Promise.all(items.map((item) => openItem(store, personId, item)));
}
