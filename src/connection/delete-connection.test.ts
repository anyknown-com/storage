import { describe, expect, it } from "vitest";
import { deleteConnection } from "./delete-connection";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";
import { readSecret } from "./read-secret";

describe("deleteConnection", () => {
  it("removes the row on its revision", async () => {
    const query = await database();
    const stored = await insertConnection(query, keyRow);

    expect(await deleteConnection(query, ann, "claude", stored?.revision ?? stale)).toBe(true);
    expect(await readConnections(query, ann)).toEqual([]);
    expect(await readSecret(query, ann, "claude")).toBeNull();
  });

  it("returns false and keeps the row on a stale revision, also after a re-create", async () => {
    const query = await database();
    const first = await insertConnection(query, keyRow);

    await deleteConnection(query, ann, "claude", first?.revision ?? stale);

    const second = await insertConnection(query, keyRow);

    expect(second?.revision).not.toBe(first?.revision);
    expect(await deleteConnection(query, ann, "claude", first?.revision ?? stale)).toBe(false);
    expect(await readConnections(query, ann)).toEqual([second]);
  });
});
