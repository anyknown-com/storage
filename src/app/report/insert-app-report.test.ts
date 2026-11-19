import { describe, expect, it } from "vitest";
import { database } from "../fixture";
import { insertAppReport } from "./insert-app-report";

const report = () => ({
  id: crypto.randomUUID(),
  slug: "flow",
  reason: "copies another site",
  email: "Ann@Example.com",
  ipHash: "hash-a",
});

const stored = `select slug, reason, email, ip_hash from app_report order by email nulls last`;

describe("insertAppReport", () => {
  it("stores a lowercased email or none, with the ip hash", async () => {
    const query = await database();

    await insertAppReport(query, report());
    await insertAppReport(query, { ...report(), email: null });

    expect(await query(stored)).toEqual([
      { slug: "flow", reason: "copies another site", email: "ann@example.com", ip_hash: "hash-a" },
      { slug: "flow", reason: "copies another site", email: null, ip_hash: "hash-a" },
    ]);
  });

  it("needs only insert on app_report", async () => {
    const query = await database();

    await query("create role reporter");
    await query("grant insert on app_report to reporter");
    await query("set role reporter");
    await insertAppReport(query, report());
    await expect(query("select id from app_report")).rejects.toThrow(/permission denied/);
    await query("reset role");

    expect(await query(stored)).toHaveLength(1);
  });
});
