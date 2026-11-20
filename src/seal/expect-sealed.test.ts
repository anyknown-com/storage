import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { clearPathsOf } from "./clear-paths-of";
import { expectSealed } from "./expect-sealed";
import { sealInventory } from "./inventory";
import { testStore } from "./test-store";
import type { Json } from "./text";
import { sealWalk } from "./walk";

const ann = "6f1c0d2e-4b7a-4c1e-9a3b-2d5e8f7a1c90";

const insert = `insert into thread (person_id, seq, id, kind, body)
  values ($1, $2, gen_random_uuid(), $3, $4::jsonb)`;

async function database() {
  const db = new PGlite();
  const query = pgWireQuery(db);

  await migrate(query);
  await query("insert into person (id, email) values ($1, 'ann@example.com')", [ann]);

  return { db, query, store: await testStore(query) };
}

describe("expectSealed", () => {
  it("passes for a body sealed with the paths of its kind", async () => {
    const { db, query, store } = await database();
    const body = { actionId: "a1", state: "pending", tool: "mail_send", args: { to: "bob" } };
    const paths = clearPathsOf(sealInventory.thread.body, "action");
    const sealed = await sealWalk(body, paths, (value) => store.vault.seal(ann, value));

    try {
      await query(insert, [ann, 1, "action", JSON.stringify(sealed)]);

      await expect(expectSealed(query, "thread")).resolves.toBeUndefined();
    } finally {
      await db.close();
    }
  });

  it("passes for a body with text as a chunk array", async () => {
    const { db, query, store } = await database();
    const body = { text: "公車到了", thinking: "check the bus" };
    const paths = clearPathsOf(sealInventory.thread.body, "response");
    const seal = (value: Json) => store.vault.seal(ann, value);
    const sealed = await sealWalk(body, paths, seal, ["text"]);

    try {
      await query(insert, [ann, 1, "response", JSON.stringify(sealed)]);

      await expect(expectSealed(query, "thread")).resolves.toBeUndefined();
    } finally {
      await db.close();
    }
  });

  it("fails for a clear string at text next to a sealed rest", async () => {
    const { db, query, store } = await database();
    const rest = await store.vault.seal(ann, { thinking: "check the bus" });

    try {
      await query(insert, [ann, 1, "response", JSON.stringify({ text: "公車到了", "~": rest })]);

      await expect(expectSealed(query, "thread")).rejects.toThrow("clear content in thread");
    } finally {
      await db.close();
    }
  });

  it("fails for clear content in a sealed place", async () => {
    const { db, query } = await database();

    try {
      await query(insert, [ann, 1, "input", JSON.stringify({ text: "買菜" })]);

      await expect(expectSealed(query, "thread")).rejects.toThrow("clear content in thread");
    } finally {
      await db.close();
    }
  });
});
