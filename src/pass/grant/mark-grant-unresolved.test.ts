import { describe, expect, it } from "vitest";
import { ann, bob, key, passDatabase } from "./fixture";
import { grantOf } from "./grant-of";
import { insertPassGrant } from "./insert-pass-grant";
import { markGrantUnresolved } from "./mark-grant-unresolved";

describe("markGrantUnresolved", () => {
  it("marks the grant of the person", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, key());

    await markGrantUnresolved(query, bob, id);
    expect(await grantOf(query, key())).toEqual({ id, unresolved: false });

    await markGrantUnresolved(query, ann, id);
    expect(await grantOf(query, key())).toEqual({ id, unresolved: true });
  });

  it("keeps the mark when the same grant is inserted again", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, key());

    await markGrantUnresolved(query, ann, id);
    await insertPassGrant(query, key());

    expect(await grantOf(query, key())).toEqual({ id, unresolved: true });
  });
});
