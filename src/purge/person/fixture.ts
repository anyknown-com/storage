import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../../migrate";
import type { Query } from "../../query";
import { connectionsOf } from "./connections-of";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

const annApp = "00000000-0000-0000-0000-0000000000a1";

const bobApp = "00000000-0000-0000-0000-0000000000b1";

const annItem = "00000000-0000-0000-0000-0000000000c1";

const annPass = "00000000-0000-0000-0000-0000000000d1";

const bobPass = "00000000-0000-0000-0000-0000000000d2";

const seed: [string, string[]][] = [
  [
    `insert into person (id, email, auth_user_id)
    values ($1, 'Ann@Example.com', 'user-ann'), ($2, 'bob@example.com', 'user-bob')`,
    [ann, bob],
  ],
  [
    `insert into thread (person_id, seq, id, kind, body)
    values ($1, thread_next_seq($1), gen_random_uuid(), 'outline', '{}'),
      ($2, thread_next_seq($2), gen_random_uuid(), 'input', '{}')`,
    [ann, bob],
  ],
  [
    `insert into item (person_id, id, goal, title, owner, state, priority, rank, seq, state_at)
    values ($1, $2, true, 'loop', 'person', 'todo', 'normal', 'a0', 1, now())`,
    [ann, annItem],
  ],
  ["update thread set item_id = $2 where person_id = $1", [ann, annItem]],
  [
    `insert into app (id, person_id, slug, title, version)
    values ($1, $2, 'ann-app', 'Ann', 1), ($3, $4, 'bob-app', 'Bob', 2)`,
    [annApp, ann, bobApp, bob],
  ],
  [
    `insert into app_version (app_id, version, manifest, note)
    values ($1, 1, '{}', 'ann v1'), ($2, 1, '{}', 'bob v1'), ($2, 2, '{}', 'bob v2')`,
    [annApp, bobApp],
  ],
  [
    `insert into app_comment (app_id, id, author, text, version) values
    ($1, gen_random_uuid(), $3, 'bob on bob', 2),
    ($1, gen_random_uuid(), $4, 'ann on bob', 2),
    ($2, gen_random_uuid(), $3, 'bob on ann', 1)`,
    [bobApp, annApp, bob, ann],
  ],
  [
    `insert into app_viewer (app_id, email)
    values ($1, 'ann@example.com'), ($1, 'cy@example.com'), ($2, 'bob@example.com')`,
    [bobApp, annApp],
  ],
  [
    `insert into app_receipt (person_id, frame_id, kind, app_id) values
    ($3, gen_random_uuid(), 'comment', $1),
    ($4, gen_random_uuid(), 'comment', $2),
    ($4, gen_random_uuid(), 'comment', $1)`,
    [bobApp, annApp, ann, bob],
  ],
  [
    `insert into app_slug_hold (slug, person_id, held_until)
    values ('ann-old', $1, now()), ('bob-old', $2, now())`,
    [ann, bob],
  ],
  [
    `insert into "user" (id, name, email, "emailVerified")
    values ('user-ann', 'Ann', 'ann@example.com', true), ('user-bob', 'Bob', 'bob@example.com', true)`,
    [],
  ],
  [
    `insert into "session" (id, "expiresAt", token, "updatedAt", "userId")
    values ('s-ann', now(), 'token-ann', now(), 'user-ann'), ('s-bob', now(), 'token-bob', now(), 'user-bob')`,
    [],
  ],
  [
    `insert into "account" (id, "accountId", "providerId", "userId", "updatedAt")
    values ('acc-ann', 'g-ann', 'google', 'user-ann', now())`,
    [],
  ],
  [
    `insert into "verification" (id, identifier, value, "expiresAt") values
    ('v1', 'sign-in-otp-ann@example.com', '111111', now()),
    ('v2', 'one-time-token:ott-ann', 'token-ann', now()),
    ('v3', 'sign-in-otp-bob@example.com', '222222', now()),
    ('v4', 'one-time-token:ott-bob', 'token-bob', now())`,
    [],
  ],
  [
    `insert into usage (owner, day, kind, amount)
    values ('platform', current_date, 'ai', 3), ($1, current_date, 'ai', 1), ($2, current_date, 'ai', 2)`,
    [ann, bob],
  ],
  [
    `insert into purge_job (person_id, id, what, target, inventory)
    values ($1, gen_random_uuid(), 'account', 'ann', '{}'), ($1, gen_random_uuid(), 'file', 'f', '{}')`,
    [ann],
  ],
  [
    `insert into pass_item (person_id, id, revision, key_id, iv, card, name_key)
    values ($1, $3, 1, 'k1', '\\x00', '\\x01', '\\x01'), ($2, $4, 1, 'k1', '\\x00', '\\x02', '\\x01')`,
    [ann, bob, annPass, bobPass],
  ],
  [
    `insert into pass_value (person_id, item_id, field, key_id, iv, sealed)
    values ($1, $2, 'password', 'k1', '\\x00', '\\x03')`,
    [ann, annPass],
  ],
  [
    `insert into pass_use (person_id, goal_id, action_id, item_id, revision, field, kind, arguments)
    values ($1, $3, gen_random_uuid(), $2, 1, 'password', 'auth', '{}')`,
    [ann, annPass, annItem],
  ],
  [
    `insert into pass_grant (person_id, goal_id, item_id, revision, field, kind, recipient)
    values ($1, $3, $2, 1, 'password', 'auth', '{}')`,
    [ann, annPass, annItem],
  ],
];

const shown = {
  person: "id",
  file: "id",
  thread: "person_id",
  item: "id",
  app: "slug",
  app_version: "note",
  app_comment: "text",
  app_viewer: "email",
  app_receipt: "person_id",
  app_slug_hold: "slug",
  user: "id",
  session: "token",
  account: "id",
  verification: "identifier",
  usage: "owner",
  purge_job: "what",
  pass_item: "person_id",
  pass_value: "person_id",
  pass_use: "person_id",
  pass_grant: "person_id",
};

const remainingStatement = `select jsonb_build_object(${Object.entries(shown)
  .map(
    ([table, column]) =>
      `'${table}', coalesce((select jsonb_agg("${column}" order by "${column}") from "${table}"), '[]')`,
  )
  .join(", ")}) as remaining`;

export async function abConnections(): Promise<() => Query> {
  const connect = connectionsOf(new PGlite());
  const query = connect();

  await migrate(query);

  for (const [statement, params] of seed) await query(statement, params);

  return connect;
}

export async function abDatabase(): Promise<Query> {
  return (await abConnections())();
}

export async function remaining(query: Query): Promise<Record<string, unknown[]>> {
  const [row] = await query<{ remaining: Record<string, unknown[]> }>(remainingStatement);

  return row.remaining;
}
