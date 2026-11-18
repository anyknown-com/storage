import { describe, expect, it } from "vitest";
import { ann, bob, database, emptyRow, goal, openedRow } from "./fixture";
import { insertWorkspace } from "./insert-workspace";
import { readWorkspace } from "./read-workspace";

describe("insertWorkspace", () => {
  it("stores a new workspace with a revision", async () => {
    const query = await database();

    expect(await insertWorkspace(query, emptyRow)).toEqual({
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
    const query = await database();
    const stored = await insertWorkspace(query, emptyRow);

    expect(await insertWorkspace(query, openedRow)).toBeNull();
    expect(await readWorkspace(query, ann, goal)).toEqual(stored);
    expect(await insertWorkspace(query, { ...openedRow, personId: bob })).toMatchObject({
      backup: openedRow.backup,
    });
  });
});
