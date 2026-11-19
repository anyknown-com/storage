import { describe, expect, it } from "vitest";
import { ann, database, readPerson } from "./fixture";
import { setPlan } from "./set-plan";

describe("setPlan", () => {
  it("starts on free with no end", async () => {
    const store = await database();

    expect(await readPerson(store)).toMatchObject({ plan: "free", planUntil: null });
  });

  it("stores the plan and its end", async () => {
    const store = await database();
    const until = new Date("2026-12-19T00:00:00Z");

    await setPlan(store, ann, "plus", until);

    expect(await readPerson(store)).toMatchObject({ plan: "plus", planUntil: until });
  });

  it("goes back to free and clears the end", async () => {
    const store = await database();

    await setPlan(store, ann, "plus", new Date("2026-12-19T00:00:00Z"));
    await setPlan(store, ann, "free", null);

    expect(await readPerson(store)).toMatchObject({ plan: "free", planUntil: null });
  });
});
