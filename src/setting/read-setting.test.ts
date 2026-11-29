import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { readSetting } from "./read-setting";
import { readSettings } from "./read-settings";
import { writeSetting } from "./write-setting";

const ann = "00000000-0000-0000-0000-000000000001";
const view = { turns: ["a", "b"] };

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return testStore(query);
}

describe("readSetting", () => {
  it("reads one row", async () => {
    const store = await database();

    await writeSetting(store, { personId: ann, name: "language", base: 0, value: "en" });
    await writeSetting(store, { personId: ann, name: "view:main", base: 0, value: view });
    await writeSetting(store, { personId: ann, name: "view:main", base: 1, value: view });

    expect(await readSetting(store, ann, "view:main")).toEqual({ version: 2, value: view });
    expect(await readSetting(store, ann, "language")).toEqual({ version: 1, value: "en" });
  });

  it("returns undefined for a missing row", async () => {
    const store = await database();

    expect(await readSetting(store, ann, "view:main")).toBeUndefined();
  });

  it("leaves view rows out of readSettings", async () => {
    const store = await database();

    await writeSetting(store, { personId: ann, name: "language", base: 0, value: "en" });
    await writeSetting(store, { personId: ann, name: "view:ledger", base: 0, value: view });

    expect(await readSettings(store, ann)).toEqual({ language: { version: 1, value: "en" } });
  });
});
