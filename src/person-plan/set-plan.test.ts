import { describe, expect, it } from "vitest";
import { ann, database, readPerson } from "./fixture";
import { setPlan } from "./set-plan";

describe("setPlan", () => {
  it("starts on free with no end", async () => {
    const query = await database();

    expect(await readPerson(query)).toMatchObject({ plan: "free", planUntil: null });
  });

  it("stores the plan and its end", async () => {
    const query = await database();
    const until = new Date("2026-12-19T00:00:00Z");

    await setPlan(query, ann, "plus", until);

    expect(await readPerson(query)).toMatchObject({ plan: "plus", planUntil: until });
  });

  it("goes back to free and clears the end", async () => {
    const query = await database();

    await setPlan(query, ann, "plus", new Date("2026-12-19T00:00:00Z"));
    await setPlan(query, ann, "free", null);

    expect(await readPerson(query)).toMatchObject({ plan: "free", planUntil: null });
  });
});
