import { describe, expect, it } from "vitest";
import { ann, bob, flow, withApp } from "./fixture";
import { readApp } from "./read-app";

describe("readApp", () => {
  it("reads the app of its owner and nobody else", async () => {
    const query = await withApp();

    expect(await readApp(query, ann, flow)).toMatchObject({ id: flow, slug: "loop-flow" });
    expect(await readApp(query, bob, flow)).toBeNull();
    expect(await readApp(query, ann, crypto.randomUUID())).toBeNull();
  });
});
