import { describe, expect, it } from "vitest";
import { ann, database } from "./fixture";
import { recordUploadId } from "./record-upload-id";

describe("recordUploadId", () => {
  it("records the upload id in a held intent and writes nothing for a revoked one", async () => {
    const query = await database();

    await query(`insert into pending_bytes (person_id, key, bytes) values ($1, 'held', 1)`, [ann]);

    expect(await recordUploadId(query, { personId: ann, key: "held" }, "u1")).toBe(true);
    expect(await recordUploadId(query, { personId: ann, key: "gone" }, "u2")).toBe(false);
    expect(await query("select key, upload_id from pending_bytes")).toEqual([
      { key: "held", upload_id: "u1" },
    ]);
  });
});
