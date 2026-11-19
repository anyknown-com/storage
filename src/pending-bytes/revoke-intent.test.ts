import { describe, expect, it } from "vitest";
import { ann, database, pending } from "./fixture";
import { revokeIntent } from "./revoke-intent";

describe("revokeIntent", () => {
  it("deletes the intent only when it was made before the given time", async () => {
    const query = await database();

    await query(
      `insert into pending_bytes (person_id, key, bytes, made_at)
      values ($1, 'old', 1, '2026-01-01'), ($1, 'new', 1, '2026-03-01')`,
      [ann],
    );
    await revokeIntent(query, { personId: ann, key: "old" }, new Date("2026-02-01"));
    await revokeIntent(query, { personId: ann, key: "new" }, new Date("2026-02-01"));

    expect(await pending(query)).toEqual([{ key: "new", bytes: 1 }]);
  });
});
