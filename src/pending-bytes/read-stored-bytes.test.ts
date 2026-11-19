import { describe, expect, it } from "vitest";
import { admitBytes } from "./admit-bytes";
import { ann, cap, database, storeBytes, storedTotal } from "./fixture";
import { readStoredBytes } from "./read-stored-bytes";

describe("readStoredBytes", () => {
  it("sums files, app blobs once per hash and workspace backups, not pending uploads", async () => {
    const query = await database();

    await storeBytes(query);
    await admitBytes(query, ann, "upload-1", 300_000, cap);

    expect(await readStoredBytes(query, ann)).toBe(storedTotal);
  });
});
