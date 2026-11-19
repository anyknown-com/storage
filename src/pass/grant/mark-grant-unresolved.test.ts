import { describe, expect, it } from "vitest";
import { ann, bob, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { grantOf } from "./grant-of";
import { insertPassGrant } from "./insert-pass-grant";
import { markGrantUnresolved } from "./mark-grant-unresolved";

describe("markGrantUnresolved", () => {
  it("marks the grant of the person", async () => {
    const store = await passDatabase();
    const { id } = await insertPassGrant(store, grantKey());

    await markGrantUnresolved(store.query, bob, id);
    expect(await grantOf(store, grantKey())).toEqual({ id, unresolved: false });

    await markGrantUnresolved(store.query, ann, id);
    expect(await grantOf(store, grantKey())).toEqual({ id, unresolved: true });
  });

  it("keeps the mark when the same grant is inserted again", async () => {
    const store = await passDatabase();
    const { id } = await insertPassGrant(store, grantKey());

    await markGrantUnresolved(store.query, ann, id);
    await insertPassGrant(store, grantKey());

    expect(await grantOf(store, grantKey())).toEqual({ id, unresolved: true });
  });
});
