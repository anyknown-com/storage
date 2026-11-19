import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";
import { clearPathsOf, type Json, sealInventory, sealWalk } from "../seal";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";

export const ann = "00000000-0000-0000-0000-000000000001";

export const cap = 1_000_000;

export const storedTotal = 700_000;

const app = "00000000-0000-0000-0000-0000000000b1";

const manifest = (sizes: [string, number][]) => ({
  entry: "index.html",
  files: sizes.map(([sha256, size]) => ({ path: sha256, size, type: "text/html", sha256 })),
});

export async function database(): Promise<Query> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  onTestFinished(async () => {
    for (const table of ["pending_bytes", "file", "app", "app_version"] as const) {
      await expectSealed(query, table);
    }
  });

  return query;
}

export async function pending(query: Query): Promise<{ key: string; bytes: number }[]> {
  return query(
    "select key, bytes::float8 as bytes from pending_bytes where person_id = $1 order by key",
    [ann],
  );
}

export async function storeBytes(query: Query): Promise<void> {
  const { vault } = await testStore(query);
  const seal = (value: Json) => vault.seal(ann, value);
  const paths = clearPathsOf(sealInventory.app_version.manifest);
  const sealedManifest = (sizes: [string, number][]) => sealWalk(manifest(sizes), paths, seal);

  await query(
    `insert into file (person_id, id, name, key, media_type, size)
    values ($1, gen_random_uuid(), $2, 'k', 'text/plain', 300000)`,
    [ann, await seal("a.txt")],
  );
  await query(
    `insert into workspace (person_id, scope, revision, bytes) values ($1, 'main', gen_random_uuid(), 200000)`,
    [ann],
  );
  await query(
    `insert into app (id, person_id, slug, title, version) values ($1, $2, 'notes', $3, 2)`,
    [app, ann, await seal("Notes")],
  );
  await query(
    `insert into app_version (app_id, version, manifest, note)
    values ($1, 1, $2, $4), ($1, 2, $3, $4)`,
    [
      app,
      JSON.stringify(await sealedManifest([["a", 100_000]])),
      JSON.stringify(
        await sealedManifest([
          ["a", 100_000],
          ["b", 100_000],
        ]),
      ),
      await seal(""),
    ],
  );
}
