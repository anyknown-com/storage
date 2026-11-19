import { describe, expect, it } from "vitest";
import { ann, bob, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { insertPassGrant } from "./insert-pass-grant";
import { removePassGrant } from "./remove-pass-grant";

describe("removePassGrant", () => {
  it("removes the grant once", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, grantKey());

    expect(await removePassGrant(query, ann, id)).toBe(true);
    expect(await removePassGrant(query, ann, id)).toBe(false);
    expect(await query("select id from pass_grant")).toEqual([]);
  });

  it("does not remove the grant of another person", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, grantKey());

    expect(await removePassGrant(query, bob, id)).toBe(false);
    expect(await query("select id from pass_grant")).toEqual([{ id }]);
  });
});
