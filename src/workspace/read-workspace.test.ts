import { describe, expect, it } from "vitest";
import { expectSealed } from "../seal/expect-sealed";
import { ann, bob, database, goal, openedRow } from "./fixture";
import { insertWorkspace } from "./insert-workspace";
import { readWorkspace } from "./read-workspace";

describe("readWorkspace", () => {
  it("reads the workspace of the person and scope", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, openedRow);

    expect(await readWorkspace(store, ann, goal)).toEqual(stored);
    expect(stored).toMatchObject({
      repo: "anyknown-com/loop",
      baseRef: "main",
      baseSha: "9f2c1e0",
    });
    await expectSealed(store.query, "workspace");
  });

  it("returns null for another person or scope", async () => {
    const store = await database();

    await insertWorkspace(store, openedRow);

    expect(await readWorkspace(store, bob, goal)).toBeNull();
    expect(await readWorkspace(store, ann, "none")).toBeNull();
  });
});
