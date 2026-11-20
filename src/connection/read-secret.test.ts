import { describe, expect, it } from "vitest";
import { ann, bob, database, keyRow } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readSecret } from "./read-secret";

describe("readSecret", () => {
  it("returns the sealed bytes, the key id and the revision, or null without a row", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    expect(await readSecret(store, ann, "claude")).toEqual({
      secret: keyRow.secret,
      iv: keyRow.iv,
      keyId: "k1",
      revision: stored?.revision,
    });
    expect(await readSecret(store, ann, "gemini")).toBeNull();
    expect(await readSecret(store, bob, "claude")).toBeNull();
  });

  it("returns an agent secret with no bytes for a Claude subscription without a secret", async () => {
    const store = await database();

    const stored = await insertConnection(store, {
      ...keyRow,
      method: "subscription",
      secret: null,
      iv: null,
      keyId: null,
    });

    expect(await readSecret(store, ann, "claude")).toEqual({
      secret: null,
      iv: null,
      keyId: null,
      revision: stored?.revision,
    });
    await expect(
      insertConnection(store, {
        ...keyRow,
        provider: "anthropic",
        secret: null,
        iv: null,
        keyId: null,
      }),
    ).rejects.toThrow(/connection_no_secret_only_claude_subscription/);
  });
});
