import { describe, expect, it } from "vitest";
import { countStalePurgeJobs } from "./count-stale-purge-jobs";
import { createPurgeJob } from "./create-purge-job";
import { database, fileJob } from "./fixture";

const old = "00000000-0000-0000-0000-00000000a001";
const done = "00000000-0000-0000-0000-00000000a002";
const fresh = "00000000-0000-0000-0000-00000000a003";
const before = new Date("2026-06-01T00:00:00Z");

describe("countStalePurgeJobs", () => {
  it("counts only open jobs created before the time", async () => {
    const query = await database();

    for (const id of [old, done, fresh]) await createPurgeJob(query, fileJob(id));

    await query("update purge_job set created_at = '2026-01-01' where id <> $1", [fresh]);
    await query("update purge_job set state = 'done' where id = $1", [done]);

    expect(await countStalePurgeJobs(query, before)).toBe(1);
  });
});
