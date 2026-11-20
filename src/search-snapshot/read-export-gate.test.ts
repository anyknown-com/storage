import { describe, expect, it } from "vitest";
import { ann, database, openPurgeJob } from "./fixture";
import { readExportGate } from "./read-export-gate";

describe("readExportGate", () => {
  it("reads closed while a purge job of the person is open", async () => {
    const query = await database();

    expect((await readExportGate(query, ann)).open).toBe(true);

    const job = await openPurgeJob(query);

    expect((await readExportGate(query, ann)).open).toBe(false);

    await query("update purge_job set state = 'done' where id = $1", [job]);

    expect((await readExportGate(query, ann)).open).toBe(true);
  });
});
