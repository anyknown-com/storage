import { describe, expect, it } from "vitest";
import { ann, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { insertPassGrant } from "./insert-pass-grant";

describe("insertPassGrant", () => {
  it("gives the stored id when the same key is inserted again", async () => {
    const query = await passDatabase();

    const first = await insertPassGrant(query, grantKey());
    const again = await insertPassGrant(query, grantKey());

    expect(again).toEqual(first);
    expect(await query("select id from pass_grant")).toEqual([first]);
  });

  it("makes a new grant when the recipient differs in one value", async () => {
    const query = await passDatabase();

    const first = await insertPassGrant(query, grantKey());

    const other = await insertPassGrant(
      query,
      grantKey({ recipient: { method: "GET", url: "https://api.example.com/me?a=2" } }),
    );

    expect(other.id).not.toBe(first.id);
  });

  it("refuses a person whose account is being deleted", async () => {
    const query = await passDatabase();

    await query("update person set deleting_at = now() where id = $1", [ann]);

    await expect(insertPassGrant(query, grantKey())).rejects.toThrow(/pass_person_closed/);
    expect(await query("select id from pass_grant")).toEqual([]);
  });
});
