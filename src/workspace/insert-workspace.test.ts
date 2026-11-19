import { describe, expect, it } from "vitest";
import { ann, bob, database, emptyRow, goal, openedRow } from "./fixture";
import { insertWorkspace } from "./insert-workspace";
import { readWorkspace } from "./read-workspace";

describe("insertWorkspace", () => {
  it("stores a new workspace with a revision", async () => {
    const store = await database();

    expect(await insertWorkspace(store, emptyRow)).toEqual({
      scope: goal,
      backup: null,
      repo: null,
      baseRef: null,
      baseSha: null,
      revision: expect.any(String),
      updatedAt: expect.any(Date),
    });
  });

  it("returns null and changes nothing when the scope has a workspace", async () => {
    const store = await database();
    const stored = await insertWorkspace(store, emptyRow);

    expect(await insertWorkspace(store, openedRow)).toBeNull();
    expect(await readWorkspace(store, ann, goal)).toEqual(stored);
    expect(await insertWorkspace(store, { ...openedRow, personId: bob })).toMatchObject({
      backup: openedRow.backup,
    });
  });
});
