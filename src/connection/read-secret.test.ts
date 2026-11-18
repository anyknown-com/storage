import { describe, expect, it } from "vitest";
import { ann, bob, database, keyRow } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readSecret } from "./read-secret";

describe("readSecret", () => {
  it("returns the sealed bytes, the key id and the revision, or null without a row", async () => {
    const query = await database();
    const stored = await insertConnection(query, keyRow);

    expect(await readSecret(query, ann, "claude")).toEqual({
      secret: keyRow.secret,
      iv: keyRow.iv,
      keyId: "k1",
      revision: stored?.revision,
    });
    expect(await readSecret(query, ann, "gemini")).toBeNull();
    expect(await readSecret(query, bob, "claude")).toBeNull();
  });
});
