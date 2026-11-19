import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { readSettings } from "./read-settings";
import { writeSetting } from "./write-setting";

const ann = "00000000-0000-0000-0000-000000000001";
const layout = { thread: { column: 1, row: 1, width: 2, height: 1, hidden: false } };

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2)", [ann, "ann@example.com"]);

  return testStore(query);
}

describe("writeSetting", () => {
  it.each([
    ["a string", "zh-Hant"],
    ["a number", 42],
    ["a boolean", false],
    ["an array", ["zh-Hant", "en"]],
    ["an object", layout],
    ["null", null],
  ])("round-trips %s value", async (_, value) => {
    const store = await database();

    expect(await writeSetting(store, { personId: ann, name: "language", base: 0, value })).toEqual({
      version: 1,
      value,
    });
    expect(await writeSetting(store, { personId: ann, name: "language", base: 1, value })).toEqual({
      version: 2,
      value,
    });
    expect(await readSettings(store, ann)).toEqual({ language: { version: 2, value } });
    await expectSealed(store.query, "setting");
  });

  it("stores the first write on base 0 as version 1", async () => {
    const store = await database();

    expect(
      await writeSetting(store, { personId: ann, name: "home.phone", base: 1, value: layout }),
    ).toBeNull();
    expect(
      await writeSetting(store, { personId: ann, name: "home.phone", base: 0, value: layout }),
    ).toEqual({
      version: 1,
      value: layout,
    });
    expect(await readSettings(store, ann)).toEqual({ "home.phone": { version: 1, value: layout } });
  });

  it("returns null and changes nothing on a wrong base", async () => {
    const store = await database();

    await writeSetting(store, { personId: ann, name: "home.phone", base: 0, value: layout });

    expect(
      await writeSetting(store, { personId: ann, name: "home.phone", base: 0, value: {} }),
    ).toBeNull();
    expect(
      await writeSetting(store, { personId: ann, name: "home.phone", base: 2, value: {} }),
    ).toBeNull();
    expect(await readSettings(store, ann)).toEqual({ "home.phone": { version: 1, value: layout } });
  });

  it("keeps the row and bumps the version on a null value", async () => {
    const store = await database();

    await writeSetting(store, { personId: ann, name: "home.phone", base: 0, value: layout });

    expect(
      await writeSetting(store, { personId: ann, name: "home.phone", base: 1, value: null }),
    ).toEqual({
      version: 2,
      value: null,
    });
    expect(await readSettings(store, ann)).toEqual({ "home.phone": { version: 2, value: null } });
  });
});
