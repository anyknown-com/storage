import { describe, expect, it } from "vitest";
import { database } from "../fixture";
import { insertAppReport } from "./insert-app-report";

const report = () => ({
  id: crypto.randomUUID(),
  slug: "flow",
  appId: "00000000-0000-0000-0000-0000000000e1",
  reason: "copies another site",
  email: "Ann@Example.com",
  ipHash: "hash-a",
});

const stored = `select slug, app_id, reason, email, ip_hash from app_report order by email nulls last`;

describe("insertAppReport", () => {
  it("stores the app id or none, a lowercased email or none, with the ip hash", async () => {
    const store = await database();
    const { query } = store;
    const row = { slug: "flow", reason: "copies another site", ip_hash: "hash-a" };

    await insertAppReport(store, report());
    await insertAppReport(store, { ...report(), appId: null, email: null });

    expect(await query(stored)).toEqual([
      { ...row, app_id: report().appId, email: "ann@example.com" },
      { ...row, app_id: null, email: null },
    ]);
  });

  it("needs only insert on app_report", async () => {
    const store = await database();
    const { query } = store;

    await query("create role reporter");
    await query("grant insert on app_report to reporter");
    await query("set role reporter");
    await insertAppReport(store, report());
    await expect(query("select id from app_report")).rejects.toThrow(/permission denied/);
    await query("reset role");

    expect(await query(stored)).toHaveLength(1);
  });
});
