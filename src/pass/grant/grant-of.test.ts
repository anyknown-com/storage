import { describe, expect, it } from "vitest";
import { bob, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { grantOf } from "./grant-of";
import { insertPassGrant } from "./insert-pass-grant";

describe("grantOf", () => {
  it("finds the grant of the exact key, with the recipient keys in any order", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, grantKey());

    expect(
      await grantOf(
        query,
        grantKey({
          recipient: { headers: {}, url: "https://api.example.com/me?a=1", method: "GET" },
        }),
      ),
    ).toEqual({ id, unresolved: false });
  });

  it("finds nothing when one part of the key differs", async () => {
    const query = await passDatabase();

    await insertPassGrant(query, grantKey());

    for (const change of [
      { personId: bob },
      { revision: 2 },
      { field: "token" },
      { kind: "provision" as const },
      { recipient: { method: "HEAD", url: "https://api.example.com/me?a=1" } },
      { recipient: { method: "GET", url: "https://api.example.com/me" } },
    ]) {
      expect(await grantOf(query, grantKey(change))).toBeNull();
    }
  });
});
