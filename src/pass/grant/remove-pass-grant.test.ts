import { describe, expect, it } from "vitest";
import { ann, bob, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { insertPassGrant } from "./insert-pass-grant";
import { removePassGrant } from "./remove-pass-grant";

describe("removePassGrant", () => {
  it("removes the grant once", async () => {
    const store = await passDatabase();
    const { id } = await insertPassGrant(store, grantKey());

    expect(await removePassGrant(store.query, ann, id)).toBe(true);
    expect(await removePassGrant(store.query, ann, id)).toBe(false);
    expect(await store.query("select id from pass_grant")).toEqual([]);
  });

  it("does not remove the grant of another person", async () => {
    const store = await passDatabase();
    const { id } = await insertPassGrant(store, grantKey());

    expect(await removePassGrant(store.query, bob, id)).toBe(false);
    expect(await store.query("select id from pass_grant")).toEqual([{ id }]);
  });
});
