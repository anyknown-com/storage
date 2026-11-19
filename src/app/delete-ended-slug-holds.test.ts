import { describe, expect, it } from "vitest";
import { deleteEndedSlugHolds } from "./delete-ended-slug-holds";
import { ann, database } from "./fixture";

const now = new Date("2026-11-20T00:00:00Z");

describe("deleteEndedSlugHolds", () => {
  it("deletes a hold that ended and keeps one that runs past now", async () => {
    const query = await database();

    await query(
      `insert into app_slug_hold (slug, person_id, held_until)
       values ('ended', $1, $2), ('running', $1, $3)`,
      [ann, new Date(now.getTime() - 1000), new Date(now.getTime() + 1000)],
    );
    await deleteEndedSlugHolds(query, now);

    expect(await query("select slug from app_slug_hold")).toEqual([{ slug: "running" }]);
  });
});
