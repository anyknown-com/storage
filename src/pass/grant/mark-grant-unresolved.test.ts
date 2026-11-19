import { describe, expect, it } from "vitest";
import { ann, bob, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { grantOf } from "./grant-of";
import { insertPassGrant } from "./insert-pass-grant";
import { markGrantUnresolved } from "./mark-grant-unresolved";

describe("markGrantUnresolved", () => {
  it("marks the grant of the person", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, grantKey());

    await markGrantUnresolved(query, bob, id);
    expect(await grantOf(query, grantKey())).toEqual({ id, unresolved: false });

    await markGrantUnresolved(query, ann, id);
    expect(await grantOf(query, grantKey())).toEqual({ id, unresolved: true });
  });

  it("keeps the mark when the same grant is inserted again", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, grantKey());

    await markGrantUnresolved(query, ann, id);
    await insertPassGrant(query, grantKey());

    expect(await grantOf(query, grantKey())).toEqual({ id, unresolved: true });
  });
});
