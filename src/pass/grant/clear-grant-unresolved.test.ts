import { describe, expect, it } from "vitest";
import { clearGrantUnresolved } from "./clear-grant-unresolved";
import { ann, bob, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { grantOf } from "./grant-of";
import { insertPassGrant } from "./insert-pass-grant";
import { markGrantUnresolved } from "./mark-grant-unresolved";

describe("clearGrantUnresolved", () => {
  it("clears the mark of the grant of the person", async () => {
    const store = await passDatabase();
    const { id } = await insertPassGrant(store, grantKey());

    await markGrantUnresolved(store.query, ann, id);
    await clearGrantUnresolved(store.query, bob, id);
    expect(await grantOf(store, grantKey())).toEqual({ id, unresolved: true });

    await clearGrantUnresolved(store.query, ann, id);
    expect(await grantOf(store, grantKey())).toEqual({ id, unresolved: false });
  });
});
