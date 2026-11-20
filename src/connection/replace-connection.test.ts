import { describe, expect, it } from "vitest";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";
import { readSecret } from "./read-secret";
import { replaceConnection } from "./replace-connection";

const subscription = {
  ...keyRow,
  method: "subscription" as const,
  secret: new Uint8Array([9, 9]),
  hint: "Claude Code",
};

describe("replaceConnection", () => {
  it("replaces the row on its revision and gives it a new revision", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);
    const replaced = await replaceConnection(store, subscription, stored?.revision ?? stale);

    expect(replaced).toMatchObject({ method: "subscription", hint: "Claude Code" });
    expect(replaced?.revision).not.toBe(stored?.revision);
    expect(await readSecret(store, ann, "claude")).toMatchObject({ secret: subscription.secret });
  });

  it("keeps cloud and mac when the row leaves them out, and sets them when it gives them", async () => {
    const store = await database();
    const stored = await insertConnection(store, { ...subscription, cloud: false, mac: true });
    const kept = await replaceConnection(store, subscription, stored?.revision ?? stale);

    expect(kept).toMatchObject({ cloud: false, mac: true });
    expect(
      await replaceConnection(store, { ...subscription, cloud: true }, kept?.revision ?? stale),
    ).toMatchObject({ cloud: true, mac: true });
  });

  it("returns null and changes nothing on a stale revision or without a row", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    expect(await replaceConnection(store, subscription, stale)).toBeNull();
    expect(
      await replaceConnection(store, { ...subscription, provider: "gemini" }, stale),
    ).toBeNull();
    expect(await readConnections(store, ann)).toEqual([stored]);
    expect(await readSecret(store, ann, "claude")).toMatchObject({ secret: keyRow.secret });
  });
});
