import type { CountedTable } from "./moved-tables";
import { tableSql } from "./table-sql";

const itemsParentsFirst = `with recursive tree (id, depth) as (
    select id, 0 from item where person_id = $1 and parent_id is null
    union all
    select i.id, tree.depth + 1 from item i join tree on i.parent_id = tree.id where i.person_id = $1
  )
  select to_jsonb(t) as row from item t join tree using (id) where t.person_id = $1
  order by tree.depth, t.id`;

const savedParentsFirst = `with recursive tree (profile_id, id, depth) as (
    select profile_id, id, 0 from browser_saved_item where person_id = $1 and parent_id is null
    union all
    select i.profile_id, i.id, tree.depth + 1 from browser_saved_item i
      join tree on i.profile_id = tree.profile_id and i.parent_id = tree.id
      where i.person_id = $1
  )
  select to_jsonb(t) as row from browser_saved_item t join tree using (profile_id, id)
  where t.person_id = $1 order by tree.depth, t.profile_id, t.id`;

const threadItems = `select jsonb_build_object('seq', seq, 'item_id', item_id) as row from thread
  where person_id = $1 and item_id is not null order by seq`;

export function exportStatement(table: CountedTable): string {
  if (table === "item") return itemsParentsFirst;
  if (table === "browser_saved_item") return savedParentsFirst;

  if (table === "thread_item") return threadItems;

  const { owned, order } = tableSql[table];

  return `select to_jsonb(t) as row from "${table}" t where ${owned("t")} order by ${order}`;
}

export function countStatement(table: CountedTable): string {
  if (table === "thread_item")
    return `select count(*)::int as n from thread where person_id = $1 and item_id is not null`;

  return `select count(*)::int as n from "${table}" t where ${tableSql[table].owned("t")}`;
}

export function importStatement(table: CountedTable): string {
  if (table === "thread_item")
    return `update thread t set item_id = r.item_id
      from json_to_recordset($2::json) as r (seq bigint, item_id uuid)
      where t.person_id = $1 and t.seq = r.seq and t.item_id is null`;

  const { owned, rows = "$2::json", conflict = "", skip } = tableSql[table];

  return `insert into "${table}" select r.* from json_populate_recordset(null::"${table}", ${rows}) r
    where ${owned("r")}${skip ? ` and not ${skip("r")}` : ""} on conflict ${conflict} do nothing`;
}
