import { describe, expect, it } from "vitest";
import type { ConnectionRow } from "./connection";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";
import { replaceConnection } from "./replace-connection";

const google: ConnectionRow = {
  ...keyRow,
  provider: "google",
  method: "oauth",
  hint: "",
  models: [],
};

describe("an oauth connection", () => {
  it("round-trips beside a key connection and is replaced only on its revision", async () => {
    const store = await database();
    const github = await insertConnection(store, { ...keyRow, provider: "github", models: [] });
    const stored = await insertConnection(store, google);

    expect(stored).toMatchObject({ provider: "google", method: "oauth", models: [] });
    expect(await readConnections(store, ann)).toEqual([github, stored]);
    expect(await replaceConnection(store, google, stale)).toBeNull();
    expect(await replaceConnection(store, google, stored?.revision ?? stale)).toMatchObject({
      method: "oauth",
    });
  });
});
