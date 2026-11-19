import { describe, expect, it } from "vitest";
import { clearGrantUnresolved } from "./clear-grant-unresolved";
import { ann, bob, key, passDatabase } from "./fixture";
import { grantOf } from "./grant-of";
import { insertPassGrant } from "./insert-pass-grant";
import { markGrantUnresolved } from "./mark-grant-unresolved";

describe("clearGrantUnresolved", () => {
  it("clears the mark of the grant of the person", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, key());

    await markGrantUnresolved(query, ann, id);
    await clearGrantUnresolved(query, bob, id);
    expect(await grantOf(query, key())).toEqual({ id, unresolved: true });

    await clearGrantUnresolved(query, ann, id);
    expect(await grantOf(query, key())).toEqual({ id, unresolved: false });
  });
});
