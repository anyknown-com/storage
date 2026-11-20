import { objectNamespaces } from "../../ownership/object-namespaces";
import type { Query } from "../../query";
import type { PurgeInventory } from "./purge-job";

type Ids = Pick<PurgeInventory, "appIds" | "workspaceScopes" | "authUserIds">;

// The Better Auth user is the one person.auth_user_id names, and the one with the person's email.
const select = `select
    coalesce((select jsonb_agg(id order by id) from app where person_id = p.id), '[]') as "appIds",
    coalesce((select jsonb_agg(scope order by scope) from workspace where person_id = p.id), '[]')
      as "workspaceScopes",
    coalesce((select jsonb_agg(a.id order by a.id) from (
      select p.auth_user_id as id where p.auth_user_id is not null
      union select u.id from "user" as u where u.email = p.email
    ) as a), '[]') as "authUserIds"
  from person as p where p.id = $1`;

export async function inventoryOf(query: Query, personId: string): Promise<PurgeInventory | null> {
  const [ids] = await query<Ids>(select, [personId]);

  if (!ids) return null;

  const prefixes = [
    ...[...objectNamespaces.person, ...objectNamespaces.held].map((prefix) =>
      prefix.replace("<personId>", personId),
    ),
    ...ids.appIds.flatMap((appId) =>
      objectNamespaces.app.map((prefix) => prefix.replace("<appId>", appId)),
    ),
  ];

  return { keys: [], prefixes, ...ids };
}
