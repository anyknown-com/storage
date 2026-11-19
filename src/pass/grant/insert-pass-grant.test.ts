import { describe, expect, it } from "vitest";
import { ann, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { insertPassGrant } from "./insert-pass-grant";

describe("insertPassGrant", () => {
  it("gives the stored id when the same key is inserted again", async () => {
    const store = await passDatabase();

    const first = await insertPassGrant(store, grantKey());
    const again = await insertPassGrant(store, grantKey());

    expect(again).toEqual(first);
    expect(await store.query("select id from pass_grant")).toEqual([first]);
  });

  it("makes a new grant when the recipient differs in one value", async () => {
    const store = await passDatabase();

    const first = await insertPassGrant(store, grantKey());

    const other = await insertPassGrant(
      store,
      grantKey({ recipient: { method: "GET", url: "https://api.example.com/me?a=2" } }),
    );

    expect(other.id).not.toBe(first.id);
  });

  it("refuses a person whose account is being deleted", async () => {
    const store = await passDatabase();

    await store.query("update person set deleting_at = now() where id = $1", [ann]);

    await expect(insertPassGrant(store, grantKey())).rejects.toThrow(/pass_person_closed/);
    expect(await store.query("select id from pass_grant")).toEqual([]);
  });
});
