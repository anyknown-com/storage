import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { expectSealed } from "../seal/expect-sealed";
import type { Store } from "../store";
import { checkedStore } from "../thread/fixture";
import type { AppManifest, NewApp } from "./app";
import { createApp } from "./create-app";
import { publishVersion } from "./publish-version";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000b1";

export const run = "00000000-0000-0000-0000-0000000000c1";

export const flow = "00000000-0000-0000-0000-0000000000e1";

export const attemptOf = (sha: string, appId = flow) =>
  `apps/${appId}/${sha.repeat(8)}-0000-4000-8000-000000000000/`;

export function manifest(sha: string): AppManifest {
  return {
    entry: "index.html",
    files: [
      {
        path: "index.html",
        size: 812,
        type: "text/html",
        sha256: sha.repeat(64),
        key: `${attemptOf(sha)}${sha.repeat(64)}`,
      },
      {
        path: "app.js",
        size: 2048,
        type: "text/javascript",
        sha256: "f".repeat(64),
        key: `${attemptOf("a")}${"f".repeat(64)}`,
      },
    ],
  };
}

export async function intend(query: Query, sha: string, personId = ann): Promise<void> {
  await query("insert into pending_bytes (person_id, key, bytes) values ($1, $2, 2860)", [
    personId,
    attemptOf(sha),
  ]);
}

export function newApp(app: Partial<NewApp> = {}): NewApp {
  return {
    personId: ann,
    id: flow,
    slug: "loop-flow",
    title: "loop 流程圖",
    itemId: goal,
    manifest: manifest("a"),
    note: "第一版",
    ...app,
  };
}

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());
  const store = await checkedStore(query);

  onTestFinished(async () => {
    for (const table of ["app", "app_version", "app_comment"] as const) {
      await expectSealed(query, table);
    }
  });

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "Bob@Example.com",
  ]);
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, thread_next_seq($1), gen_random_uuid(), 'outline', '{}')`,
    [ann],
  );
  await query(
    `insert into item (person_id, id, goal, title, owner, state, priority, rank, seq, state_at)
     values ($1, $2, true, $3, 'person', 'todo', 'normal', 'a0', 1, now())`,
    [ann, goal, await store.vault.seal(ann, "loop")],
  );

  return store;
}

export async function withApp(): Promise<Store> {
  const store = await database();

  await intend(store.query, "a");
  await createApp(store, newApp(), { id: crypto.randomUUID(), runId: run, model: "fake" });

  return store;
}

export async function withTwoVersions(): Promise<Store> {
  const store = await withApp();

  await intend(store.query, "b");
  await publishVersion(
    store,
    { personId: ann, appId: flow, base: 1, manifest: manifest("b"), note: "v2", resolves: [] },
    { id: crypto.randomUUID() },
  );

  return store;
}

export async function makePublic(query: Query, appId = flow) {
  await query("update app set visibility = 'public' where id = $1", [appId]);
}
