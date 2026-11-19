import { PGlite } from "@electric-sql/pglite";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import type { Query } from "../../query";
import type { NewPassItem, SealedBytes } from "./types";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const github = "00000000-0000-0000-0000-0000000000c1";

export const figma = "00000000-0000-0000-0000-0000000000c2";

export function sealed(byte: number): SealedBytes {
  return {
    keyId: "k1",
    iv: new Uint8Array(12).fill(byte),
    sealed: new Uint8Array([byte, byte + 1]),
  };
}

export const githubItem: NewPassItem = {
  personId: ann,
  itemId: github,
  nameKey: new Uint8Array([1]),
  card: sealed(1),
  values: [
    { field: "password", value: sealed(2) },
    { field: "token", value: sealed(3) },
  ],
};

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

export function closePerson(query: Query, personId: string) {
  return query("update person set deleting_at = now() where id = $1", [personId]);
}

export async function storedValues(query: Query, personId: string, itemId: string) {
  const rows = await query<{ field: string } & SealedBytes>(
    `select field, key_id as "keyId", iv, sealed from pass_value
    where person_id = $1 and item_id = $2 order by field`,
    [personId, itemId],
  );

  return rows.map(({ field, ...value }) => ({ field, value: bytesOf(value) }));
}

export function bytesOf(card: SealedBytes): SealedBytes {
  return { keyId: card.keyId, iv: new Uint8Array(card.iv), sealed: new Uint8Array(card.sealed) };
}
