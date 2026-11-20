import { describe, expect, it } from "vitest";
import { ann, database } from "./fixture";
import { readIntentsCovering } from "./read-intents-covering";

describe("readIntentsCovering", () => {
  it("answers the intents whose key starts one of the keys, read as plain text, with their upload ids", async () => {
    const query = await database();

    await query(
      `insert into pending_bytes (person_id, key, bytes, upload_id)
      values ($1, 'apps/a1/', 1, null), ($1, 'search/s1', 1, 'u1'), ($1, 'x_y', 1, null)`,
      [ann],
    );

    expect(await readIntentsCovering(query, ["apps/a1/blob", "search/s1", "xzy/blob"])).toEqual([
      { personId: ann, key: "apps/a1/", madeAt: expect.any(Date), uploadId: null },
      { personId: ann, key: "search/s1", madeAt: expect.any(Date), uploadId: "u1" },
    ]);
  });
});
