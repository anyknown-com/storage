import { describe, expect, it } from "vitest";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";
import { writeState } from "./write-state";

describe("writeState", () => {
  it("sets the state on its revision and gives the row a new revision", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);
    const failed = await writeState(store, ann, "claude", "failed", stored?.revision ?? stale);

    expect(failed).toEqual({ ...stored, state: "failed", revision: expect.any(String) });
    expect(failed?.revision).not.toBe(stored?.revision);
  });

  it("returns null and changes nothing on a stale revision", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    expect(await writeState(store, ann, "claude", "failed", stale)).toBeNull();
    expect(await readConnections(store, ann)).toEqual([stored]);
  });
});
