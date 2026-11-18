import { describe, expect, it } from "vitest";
import { ann, database, keyRow, stale } from "./fixture";
import { insertConnection } from "./insert-connection";
import { readSecret } from "./read-secret";
import { resealConnection } from "./reseal-connection";

const sealed = { secret: new Uint8Array([4, 5, 6]), iv: new Uint8Array(12).fill(8), keyId: "k2" };

describe("resealConnection", () => {
  it("stores the new sealed bytes on its revision with a new revision", async () => {
    const query = await database();
    const stored = await insertConnection(query, keyRow);

    const resealed = await resealConnection(
      query,
      ann,
      "claude",
      sealed,
      stored?.revision ?? stale,
    );

    expect(resealed).toEqual({ ...stored, revision: expect.any(String) });
    expect(resealed?.revision).not.toBe(stored?.revision);
    expect(await readSecret(query, ann, "claude")).toEqual({
      ...sealed,
      revision: resealed?.revision,
    });
  });

  it("returns null and changes nothing on a stale revision", async () => {
    const query = await database();
    const stored = await insertConnection(query, keyRow);

    expect(await resealConnection(query, ann, "claude", sealed, stale)).toBeNull();
    expect(await readSecret(query, ann, "claude")).toEqual({
      secret: keyRow.secret,
      iv: keyRow.iv,
      keyId: "k1",
      revision: stored?.revision,
    });
  });
});
