import { describe, expect, it } from "vitest";
import { ann, flow, withApp } from "./fixture";
import { readAppById } from "./read-app-by-id";

describe("readAppById", () => {
  it("reads any person's app by id with its current slug and owner", async () => {
    const query = await withApp();

    expect(await readAppById(query, flow)).toMatchObject({
      id: flow,
      slug: "loop-flow",
      personId: ann,
      ownerEmail: "ann@example.com",
      takenDownAt: null,
    });
    expect(await readAppById(query, crypto.randomUUID())).toBeNull();
  });
});
