import { describe, expect, it } from "vitest";
import { ann, bob, goal, item, key, passDatabase } from "./fixture";
import { insertPassGrant } from "./insert-pass-grant";
import { readPassGrants } from "./read-pass-grants";

describe("readPassGrants", () => {
  it("gives the grants of the person, newest first", async () => {
    const query = await passDatabase();
    const head = { method: "HEAD", url: "https://api.example.com/me" };
    const older = await insertPassGrant(query, key());
    const newer = await insertPassGrant(query, key({ recipient: head }));

    await insertPassGrant(query, key({ personId: bob }));

    const grants = await readPassGrants(query, ann);

    expect(grants.map(({ id }) => id)).toEqual([newer.id, older.id]);
    expect(grants[0]).toEqual({
      id: newer.id,
      goalId: goal,
      itemId: item,
      revision: 1,
      field: "password",
      kind: "auth",
      recipient: head,
      unresolved: false,
      createdAt: expect.any(Date),
    });
  });
});
