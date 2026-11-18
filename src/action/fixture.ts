import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { appendRow } from "../thread/append-row";
import type { ThreadRow } from "../thread/row";
import type { ActionBody, ActionState } from "./action";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000b1";

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return query;
}

export function actionBody(actionId: string, state: ActionState): ActionBody {
  return {
    actionId,
    tool: "mail_send",
    kind: "mail",
    scope: goal,
    args: { to: ["jason@example.com"], subject: "Re: 週四的會" },
    level: "answered",
    state,
  };
}

export function appended(
  query: Query,
  personId: string,
  kind: "action" | "permission",
  body: unknown,
): Promise<ThreadRow> {
  return appendRow(query, { personId, id: crypto.randomUUID(), kind, body });
}
