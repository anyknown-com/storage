import { describe, expect, it } from "vitest";
import { ann, database } from "./fixture";
import { readIntentsCovering } from "./read-intents-covering";

describe("readIntentsCovering", () => {
  it("answers the intents whose key starts one of the keys, read as plain text", async () => {
    const query = await database();

    await query(
      "insert into pending_bytes (person_id, key, bytes) values ($1, 'apps/a1/', 1), ($1, 'x_y', 1)",
      [ann],
    );

    expect(await readIntentsCovering(query, ["apps/a1/blob", "xzy/blob"])).toEqual([
      { personId: ann, key: "apps/a1/", madeAt: expect.any(Date) },
    ]);
  });
});
