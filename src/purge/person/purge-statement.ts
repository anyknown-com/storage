import { ownershipInventory } from "../../ownership/ownership-inventory";
import type { PurgedOwnership, TableOwnership } from "../../ownership/types";
import { deletedLater } from "./deleted-later";
import { ruleCondition } from "./rule-condition";
import { slugHolds } from "./slug-holds";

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

  const loss = `loss as (select exists (select 1 from file where person_id = ${personId()}
    and lost_at is not null and lost_reported_at is null) as held)`;

  const held = slugHolds(personId());

  const deletes = Object.keys(inventory).map((table) => {
    const later = deletedLater[table];

    return `gone_${table} as (delete from "${table}" where not (select held from loss)
      and (${ownedRows(table)})${later ? ` and not (${later})` : ""})`;
  });

  return {
    sql: `with ${[me, loss, held, ...deletes].join(",\n")}\nselect held from loss`,
    paramCount,
  };
}
