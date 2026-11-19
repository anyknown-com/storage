import { ownershipInventory } from "../../ownership/ownership-inventory";
import type { PurgedOwnership, TableOwnership } from "../../ownership/types";
import { deletedLater } from "./deleted-later";
import { ruleCondition } from "./rule-condition";

const tables: Record<string, TableOwnership> = ownershipInventory;

const inventory = Object.fromEntries(
  Object.entries(tables).filter(
    (entry): entry is [string, PurgedOwnership] => entry[1][0].kind !== "person-cascade",
  ),
);

export function purgeStatement(): { sql: string; paramCount: number } {
  let paramCount = 0;

  const personId = () => `$${++paramCount}`;

  const ownedRows = (table: string): string =>
    inventory[table].map((rule) => `(${ruleCondition(rule, personId, ownedRows)})`).join(" or ");

  const me = `me as (select email, auth_user_id from person where id = ${personId()})`;

  const deletes = Object.keys(inventory).map((table) => {
    const later = deletedLater[table];

    return `gone_${table} as (delete from "${table}" where (${ownedRows(table)})${later ? ` and not (${later})` : ""})`;
  });

  return { sql: `with ${[me, ...deletes].join(",\n")}\nselect 1`, paramCount };
}
