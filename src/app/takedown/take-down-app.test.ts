import { describe, expect, it } from "vitest";
import { ann, flow, withApp } from "../fixture";
import { readAppBySlug } from "../read-app-by-slug";
import { takeDownApp } from "./take-down-app";

describe("takeDownApp", () => {
  it("marks the app of the id once and keeps the first time and reason", async () => {
    const query = await withApp();
    const first = await takeDownApp(query, flow, "phishing");

    expect(first).toMatchObject({
      id: flow,
      personId: ann,
      slug: "loop-flow",
      title: expect.any(String),
    });
    expect(await takeDownApp(query, flow, "again")).toEqual(first);
    expect(await readAppBySlug(query, "loop-flow")).toMatchObject({
      takenDownAt: first?.takenDownAt,
    });
    expect(await query("select taken_down_reason from app where id = $1", [flow])).toEqual([
      { taken_down_reason: "phishing" },
    ]);
    expect(await takeDownApp(query, crypto.randomUUID(), "phishing")).toBeNull();
  });

  it("refuses an app whose purge is pending", async () => {
    const query = await withApp();

    await query("update app set purge_pending = true where id = $1", [flow]);

    expect(await takeDownApp(query, flow, "phishing")).toBeNull();
  });
});
