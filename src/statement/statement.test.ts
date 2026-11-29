import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { expectSealed } from "../seal/expect-sealed";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { addStatement } from "./add-statement";
import { readStatements } from "./read-statements";
import { removeStatement } from "./remove-statement";
import { setStatement } from "./set-statement";
import type { NewStatement } from "./statement";

const ann = "00000000-0000-0000-0000-000000000001";
const bob = "00000000-0000-0000-0000-000000000002";
const goal = "00000000-0000-0000-0000-0000000000b1";
const missing = "00000000-0000-0000-0000-0000000000c1";

const noInstall: NewStatement = {
  text: "GLM must not install packages",
  reading: { environment: "all", model: "glm-5", target: null, kinds: ["install"], level: "never" },
  patterns: [{ regex: "^Bash npm install", level: "never" }],
};

const cloudMail: NewStatement = {
  text: "Ask me before mail in the cloud",
  reading: { environment: "cloud", model: null, target: goal, kinds: [], level: "ask" },
  patterns: [],
};

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);

  return testStore(query);
}

describe("statement", () => {
  it("adds statements with sealed text and patterns and lists them for their person only", async () => {
    const store = await database();
    const first = await addStatement(store, ann, noInstall);
    const second = await addStatement(store, ann, cloudMail);

    expect(first).toEqual({ id: expect.any(String), createdAt: expect.any(Date), ...noInstall });
    expect(await readStatements(store, ann)).toEqual([first, second]);
    expect(await readStatements(store, bob)).toEqual([]);
    await expectSealed(store.query, "statement");
  });

  it("replaces text, reading and patterns by id", async () => {
    const store = await database();
    const { id, createdAt } = await addStatement(store, ann, noInstall);
    const changed = { ...cloudMail, patterns: [{ regex: "^mail ", level: "direct" as const }] };

    expect(await setStatement(store, ann, id, changed)).toEqual({ id, createdAt, ...changed });
    expect(await readStatements(store, ann)).toEqual([{ id, createdAt, ...changed }]);
    await expectSealed(store.query, "statement");
  });

  it("sets nothing for a missing id or another person", async () => {
    const store = await database();
    const added = await addStatement(store, ann, noInstall);

    expect(await setStatement(store, ann, missing, cloudMail)).toBeNull();
    expect(await setStatement(store, bob, added.id, cloudMail)).toBeNull();
    expect(await readStatements(store, ann)).toEqual([added]);
  });

  it("removes a statement of its person only", async () => {
    const store = await database();
    const first = await addStatement(store, ann, noInstall);
    const second = await addStatement(store, ann, cloudMail);

    expect(await removeStatement(store, bob, first.id)).toBe(false);
    expect(await removeStatement(store, ann, first.id)).toBe(true);
    expect(await removeStatement(store, ann, first.id)).toBe(false);
    expect(await readStatements(store, ann)).toEqual([second]);
  });
});
