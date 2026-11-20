import { describe, expect, it } from "vitest";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";
import { writeMac } from "./write-mac";

const subscription = {
  ...keyRow,
  method: "subscription" as const,
  secret: null,
  iv: null,
  keyId: null,
};

describe("writeMac", () => {
  it("sets mac on its revision and gives the row a new revision", async () => {
    const store = await database();
    const stored = await insertConnection(store, subscription);
    const mac = await writeMac(store, ann, "claude", true, stored?.revision ?? stale);

    expect(mac).toEqual({ ...stored, mac: true, revision: expect.any(String) });
    expect(mac?.revision).not.toBe(stored?.revision);
    expect(await writeMac(store, ann, "claude", false, mac?.revision ?? stale)).toMatchObject({
      cloud: true,
      mac: false,
    });
  });

  it("returns null and changes nothing on a stale revision", async () => {
    const store = await database();
    const stored = await insertConnection(store, subscription);

    expect(await writeMac(store, ann, "claude", true, stale)).toBeNull();
    expect(await readConnections(store, ann)).toEqual([stored]);
  });

  it("refuses mac on a key row", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    await expect(writeMac(store, ann, "claude", true, stored?.revision ?? stale)).rejects.toThrow(
      /connection_mac_only_claude_subscription/,
    );
  });
});
