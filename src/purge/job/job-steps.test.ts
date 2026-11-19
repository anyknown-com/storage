import { describe, expect, it } from "vitest";
import { advanceJob } from "./advance-job";
import { createPurgeJob } from "./create-purge-job";
import { failJob } from "./fail-job";
import { ann, database, fileJob } from "./fixture";
import { readOpenJobs } from "./read-open-jobs";

const job = "00000000-0000-0000-0000-00000000a001";

describe("advanceJob, failJob and readOpenJobs", () => {
  it("advances only from the current step and is done after the last", async () => {
    const query = await database();

    await createPurgeJob(query, fileJob(job));

    expect(await advanceJob(query, ann, job, 0, 2)).toMatchObject({ step: 1, state: "open" });
    expect(await advanceJob(query, ann, job, 0, 2)).toBeNull();
    expect(await advanceJob(query, ann, job, 1, 2)).toMatchObject({ step: 2, state: "done" });
    expect(await readOpenJobs(query, { personId: ann })).toEqual([]);
  });

  it("counts a failure on the same step and finds the job for the re-drive", async () => {
    const query = await database();

    await createPurgeJob(query, fileJob(job));

    expect(await failJob(query, ann, job, "r2 503")).toMatchObject({
      step: 0,
      attempts: 1,
      error: "r2 503",
    });
    expect(await readOpenJobs(query, { personId: ann })).toMatchObject([{ id: job, attempts: 1 }]);
    expect(await readOpenJobs(query, { before: new Date(Date.now() - 600_000) })).toEqual([]);
    expect(await readOpenJobs(query, { before: new Date(Date.now() + 1000) })).toMatchObject([
      { id: job },
    ]);
    expect(await advanceJob(query, ann, job, 0, 2)).toMatchObject({ step: 1, error: null });
  });
});
