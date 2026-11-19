import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import { readPersonOf } from "./read-person-of";

const ann = "00000000-0000-0000-0000-000000000001";

async function database() {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return query;
}

describe("readPersonOf", () => {
  it("gives the person of the email", async () => {
    const query = await database();

    expect(await readPersonOf(query, "ann@example.com")).toEqual({ id: ann, deletingAt: null });
  });

  it("gives the deleting mark", async () => {
    const query = await database();

    await query("update person set deleting_at = now() where id = $1", [ann]);

    expect((await readPersonOf(query, "ann@example.com"))?.deletingAt).toBeInstanceOf(Date);
  });

  it("gives null for an unknown email and makes no row", async () => {
    const query = await database();

    expect(await readPersonOf(query, "bob@example.com")).toBeNull();
    expect(await query("select id from person")).toEqual([{ id: ann }]);
  });
});
