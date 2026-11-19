import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";

export const ann = "00000000-0000-0000-0000-000000000001";

export type PersonColumns = {
  plan: string;
  planUntil: Date | null;
  termsVersion: string | null;
  termsAt: Date | null;
  deletingAt: Date | null;
  authUserId: string | null;
};

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return query;
}

export async function readPerson(query: Query, personId = ann): Promise<PersonColumns> {
  const [row] = await query<PersonColumns>(
    `select plan, plan_until as "planUntil", terms_version as "termsVersion",
      terms_at as "termsAt", deleting_at as "deletingAt", auth_user_id as "authUserId"
    from person where id = $1`,
    [personId],
  );

  return row;
}
