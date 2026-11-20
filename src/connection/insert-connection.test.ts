import { describe, expect, it } from "vitest";
import { ann, bob, database, keyRow } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";

describe("insertConnection", () => {
  it("stores the first row with a new revision", async () => {
    const store = await database();

    expect(await insertConnection(store, keyRow)).toEqual({
      provider: "claude",
      method: "key",
      hint: keyRow.hint,
      revision: expect.stringMatching(/^[0-9a-f-]{36}$/),
      state: "ok",
      models: keyRow.models,
      checkedAt: keyRow.checkedAt,
      cloud: true,
      mac: false,
    });
  });

  it("keeps one row per person and provider", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    expect(await insertConnection(store, { ...keyRow, hint: "sk-ant-••••0000" })).toBeNull();
    expect(await readConnections(store, ann)).toEqual([stored]);
    expect(await insertConnection(store, { ...keyRow, provider: "gemini" })).not.toBeNull();
    expect(await insertConnection(store, { ...keyRow, personId: bob })).not.toBeNull();
  });

  it("stores a Mac-only Claude subscription and refuses the Mac for a key row", async () => {
    const store = await database();

    const mac = {
      ...keyRow,
      method: "subscription" as const,
      secret: null,
      iv: null,
      keyId: null,
      cloud: false,
      mac: true,
    };

    expect(await insertConnection(store, mac)).toMatchObject({ cloud: false, mac: true });
    await expect(
      insertConnection(store, { ...keyRow, provider: "gemini", mac: true }),
    ).rejects.toThrow(/connection_mac_only_claude_subscription/);
  });
});
