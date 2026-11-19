import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Store } from "../store";
import { checkedStore } from "../thread/fixture";
import { appendRow } from "../thread/append-row";
import type { ThreadRow } from "../thread/row";
import type { ActionBody, ActionState } from "./action";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000b1";

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());
  const store = await checkedStore(query);

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return store;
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
  store: Store,
  personId: string,
  kind: "action" | "permission",
  body: unknown,
): Promise<ThreadRow> {
  return appendRow(store, { personId, id: crypto.randomUUID(), kind, body });
}
