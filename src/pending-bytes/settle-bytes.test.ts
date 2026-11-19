import { describe, expect, it } from "vitest";
import { admitBytes } from "./admit-bytes";
import { ann, cap, database, pending } from "./fixture";
import { settleBytes } from "./settle-bytes";

describe("settleBytes", () => {
  it("deletes the pending row and frees its bytes", async () => {
    const query = await database();
    const reservation = await admitBytes(query, ann, "upload-1", 900_000, cap);

    await settleBytes(query, reservation!);

    expect(await pending(query)).toEqual([]);
    expect(await admitBytes(query, ann, "upload-2", 900_000, cap)).not.toBeNull();
  });

  it("keeps the other pending rows", async () => {
    const query = await database();
    const first = await admitBytes(query, ann, "upload-1", 300_000, cap);

    await admitBytes(query, ann, "upload-2", 300_000, cap);
    await settleBytes(query, first!);

    expect(await pending(query)).toEqual([{ key: "upload-2", bytes: 300_000 }]);
  });
});
