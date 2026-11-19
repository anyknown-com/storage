import { describe, expect, it } from "vitest";
import { ann, flow, withApp } from "./fixture";
import { readAppBySlug } from "./read-app-by-slug";

describe("readAppBySlug", () => {
  it("reads any person's app by slug with its owner", async () => {
    const query = await withApp();

    expect(await readAppBySlug(query, "loop-flow")).toMatchObject({
      id: flow,
      visibility: "private",
      sharedVersion: null,
      personId: ann,
      ownerEmail: "ann@example.com",
      takenDownAt: null,
    });
    expect(await readAppBySlug(query, "nothing-here")).toBeNull();
  });
});
