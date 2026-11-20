import { describe, expect, it } from "vitest";
import { ann, bob, database, keyRow } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";

describe("readConnections", () => {
  it("returns the person's connections with their revision and never the secret", async () => {
    const store = await database();
    const stored = await insertConnection(store, keyRow);

    await insertConnection(store, { ...keyRow, provider: "gemini" });

    const connections = await readConnections(store, ann);

    expect(connections.map((connection) => connection.provider)).toEqual(["claude", "gemini"]);
    expect(connections[0]).toEqual(stored);
    expect(Object.keys(connections[0] ?? {}).toSorted()).toEqual([
      "checkedAt",
      "cloud",
      "hint",
      "mac",
      "method",
      "models",
      "provider",
      "revision",
      "state",
    ]);
    expect(await readConnections(store, bob)).toEqual([]);
  });
});
