import { describe, expect, it } from "vitest";
import { ann, database } from "./fixture";
import { readExpiredUploads } from "./read-expired-uploads";

describe("readExpiredUploads", () => {
  it("answers the intents made before the given time that hold an upload id", async () => {
    const query = await database();

    await query(
      `insert into pending_bytes (person_id, key, bytes, made_at, upload_id)
      values ($1, 'a', 1, '2026-01-01', 'u1'), ($1, 'b', 1, '2026-01-01', null),
        ($1, 'c', 1, '2026-03-01', 'u3')`,
      [ann],
    );

    expect(await readExpiredUploads(query, new Date("2026-02-01"))).toEqual([
      { personId: ann, key: "a", madeAt: new Date("2026-01-01"), uploadId: "u1" },
    ]);
  });
});
