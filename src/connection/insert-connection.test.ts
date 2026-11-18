import { describe, expect, it } from "vitest";
import { ann, bob, database, keyRow } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readConnections } from "./read-connections";

describe("insertConnection", () => {
  it("stores the first row with a new revision", async () => {
    const query = await database();

    expect(await insertConnection(query, keyRow)).toEqual({
      provider: "claude",
      method: "key",
      hint: keyRow.hint,
      revision: expect.stringMatching(/^[0-9a-f-]{36}$/),
      state: "ok",
      models: keyRow.models,
      checkedAt: keyRow.checkedAt,
    });
  });

  it("keeps one row per person and provider", async () => {
    const query = await database();
    const stored = await insertConnection(query, keyRow);

    expect(await insertConnection(query, { ...keyRow, hint: "sk-ant-••••0000" })).toBeNull();
    expect(await readConnections(query, ann)).toEqual([stored]);
    expect(await insertConnection(query, { ...keyRow, provider: "gemini" })).not.toBeNull();
    expect(await insertConnection(query, { ...keyRow, personId: bob })).not.toBeNull();
  });
});
