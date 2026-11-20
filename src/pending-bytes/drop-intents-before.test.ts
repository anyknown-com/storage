import { describe, expect, it } from "vitest";
import { dropIntentsBefore } from "./drop-intents-before";
import { ann, database, pending } from "./fixture";

describe("dropIntentsBefore", () => {
  it("deletes every intent made before the given time and keeps the newer ones", async () => {
    const query = await database();

    await query(
      `insert into pending_bytes (person_id, key, bytes, made_at)
      values ($1, 'a', 1, '2026-01-01'), ($1, 'b', 1, '2026-01-02'), ($1, 'c', 1, '2026-03-01')`,
      [ann],
    );
    await dropIntentsBefore(query, new Date("2026-02-01"));

    expect(await pending(query)).toEqual([{ key: "c", bytes: 1 }]);
  });

  it("keeps an old intent that holds an upload id, whose abort is not confirmed yet", async () => {
    const query = await database();

    await query(
      `insert into pending_bytes (person_id, key, bytes, made_at, upload_id)
      values ($1, 'a', 1, '2026-01-01', 'u1')`,
      [ann],
    );
    await dropIntentsBefore(query, new Date("2026-02-01"));

    expect(await pending(query)).toEqual([{ key: "a", bytes: 1 }]);
  });
});
