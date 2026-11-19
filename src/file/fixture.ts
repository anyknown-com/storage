import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../migrate";
import type { Query } from "../query";
import type { NewFile, StoredFile } from "./file";
import { insertFile } from "./insert-file";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export function newFile(id: string, personId = ann): NewFile {
  return {
    personId,
    id,
    name: "IMG_2231.heic",
    key: `${personId}/${id}/attempt-1`,
    mediaType: "image/heic",
    size: 3_100_000,
    width: 4032,
    height: 3024,
  };
}

export async function database(): Promise<Query> {
  const db = new PGlite();

  const query: Query = async <Row>(sql: string, params?: unknown[]) =>
    (await db.query<Row>(sql, params)).rows;

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return query;
}

export async function attach(query: Query, seq: number, ids: string[]) {
  await query(
    `insert into thread (person_id, seq, id, kind, body) values ($1, $2, gen_random_uuid(), 'input', '{}')`,
    [ann, seq],
  );
  await query("update file set input_seq = $2 where person_id = $1 and id = any($3::uuid[])", [
    ann,
    seq,
    ids,
  ]);
}

export async function intend(query: Query, file: NewFile): Promise<void> {
  await query("insert into pending_bytes (person_id, key, bytes) values ($1, $2, $3)", [
    file.personId,
    file.key,
    file.size,
  ]);
}

export async function insertIntended(query: Query, file: NewFile) {
  await intend(query, file);

  return insertFile(query, file);
}

export async function storeFile(query: Query, file: NewFile): Promise<StoredFile> {
  const inserted = await insertIntended(query, file);

  if (inserted.answer !== "won") throw new Error(inserted.answer);

  return inserted.file;
}

export async function intents(query: Query): Promise<string[]> {
  const rows = await query<{ key: string }>("select key from pending_bytes order by key");

  return rows.map(({ key }) => key);
}
