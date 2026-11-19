import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import type { Query } from "../query";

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

  return query;
}

export async function pending(query: Query): Promise<{ key: string; bytes: number }[]> {
  return query(
    "select key, bytes::float8 as bytes from pending_bytes where person_id = $1 order by key",
    [ann],
  );
}

export async function storeBytes(query: Query): Promise<void> {
  await query(
    `insert into file (person_id, id, name, key, media_type, size)
    values ($1, gen_random_uuid(), 'a.txt', 'k', 'text/plain', 300000)`,
    [ann],
  );
  await query(
    `insert into workspace (person_id, scope, revision, bytes) values ($1, 'main', gen_random_uuid(), 200000)`,
    [ann],
  );
  await query(
    `insert into app (id, person_id, slug, title, version) values ($1, $2, 'notes', 'Notes', 2)`,
    [app, ann],
  );
  await query(
    `insert into app_version (app_id, version, manifest, note)
    values ($1, 1, $2, ''), ($1, 2, $3, '')`,
    [
      app,
      JSON.stringify(manifest([["a", 100_000]])),
      JSON.stringify(
        manifest([
          ["a", 100_000],
          ["b", 100_000],
        ]),
      ),
    ],
  );
}
