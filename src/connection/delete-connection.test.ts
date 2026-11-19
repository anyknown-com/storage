import { describe, expect, it } from "vitest";
import { deleteConnection } from "./delete-connection";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";
import { readSecret } from "./read-secret";

describe("deleteConnection", () => {
  it("removes the row on its revision", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    expect(await deleteConnection(store, ann, "claude", stored?.revision ?? stale)).toBe(true);
    expect(await readConnections(store, ann)).toEqual([]);
    expect(await readSecret(store, ann, "claude")).toBeNull();
  });

  it("returns false and keeps the row on a stale revision, also after a re-create", async () => {
    const store = await database();
    const first = await insertConnection(store, keyRow);

    await deleteConnection(store, ann, "claude", first?.revision ?? stale);

    const second = await insertConnection(store, keyRow);

    expect(second?.revision).not.toBe(first?.revision);
    expect(await deleteConnection(store, ann, "claude", first?.revision ?? stale)).toBe(false);
    expect(await readConnections(store, ann)).toEqual([second]);
  });
});
