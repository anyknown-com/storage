import { describe, expect, it } from "vitest";
import { markDeleting } from "../person-plan/mark-deleting";
import { testStore } from "../seal/test-store";
import { admitBytes } from "./admit-bytes";
import { ann, cap, database, pending, storeBytes } from "./fixture";

describe("admitBytes", () => {
  it("stores a pending row under the cap", async () => {
    const query = await database();

    expect(await admitBytes(query, ann, "upload-1", 400_000, cap)).toEqual({
      personId: ann,
      key: "upload-1",
      bytes: 400_000,
    });
    expect(await pending(query)).toEqual([{ key: "upload-1", bytes: 400_000 }]);
  });

  it("counts other pending rows and refuses past the cap", async () => {
    const query = await database();

    await admitBytes(query, ann, "upload-1", 600_000, cap);

    expect(await admitBytes(query, ann, "upload-2", 500_000, cap)).toBeNull();
    expect(await pending(query)).toEqual([{ key: "upload-1", bytes: 600_000 }]);
  });

  it("replaces the pending row of the same key", async () => {
    const query = await database();

    await admitBytes(query, ann, "upload-1", 600_000, cap);

    expect(await admitBytes(query, ann, "upload-1", 900_000, cap)).not.toBeNull();
    expect(await pending(query)).toEqual([{ key: "upload-1", bytes: 900_000 }]);
  });

  it("counts files, app blobs once per hash and workspace backups", async () => {
    const query = await database();

    await storeBytes(query);

    expect(await admitBytes(query, ann, "upload-1", 300_001, cap)).toBeNull();
    expect(await admitBytes(query, ann, "upload-1", 300_000, cap)).not.toBeNull();
  });

  it("refuses a person with the deleting mark", async () => {
    const query = await database();

    await markDeleting(await testStore(query), ann);

    expect(await admitBytes(query, ann, "upload-1", 1, cap)).toBeNull();
    expect(await pending(query)).toEqual([]);
  });
});
