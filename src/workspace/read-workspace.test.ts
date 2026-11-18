import { describe, expect, it } from "vitest";
import { ann, bob, database, goal, openedRow } from "./fixture";
import { insertWorkspace } from "./insert-workspace";
import { readWorkspace } from "./read-workspace";

describe("readWorkspace", () => {
  it("reads the workspace of the person and scope", async () => {
    const query = await database();
    const stored = await insertWorkspace(query, openedRow);

    expect(await readWorkspace(query, ann, goal)).toEqual(stored);
    expect(stored).toMatchObject({
      repo: "anyknown-com/loop",
      baseRef: "main",
      baseSha: "9f2c1e0",
    });
  });

  it("returns null for another person or scope", async () => {
    const query = await database();

    await insertWorkspace(query, openedRow);

    expect(await readWorkspace(query, bob, goal)).toBeNull();
    expect(await readWorkspace(query, ann, "none")).toBeNull();
  });
});
