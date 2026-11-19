import { describe, expect, it } from "vitest";
import { ann, bob, database, newFile, storeFile } from "./fixture";
import { markLost } from "./mark-lost";
import { markLostReported } from "./mark-lost-reported";
import { readUnreportedLost } from "./read-unreported-lost";
import { scrubFile } from "./scrub-file";

const id = "00000000-0000-0000-0000-0000000000f1";

describe("markLostReported", () => {
  it("takes a report out of the unreported ones, also after the file is purged", async () => {
    const { query, store } = await database();

    for (const personId of [ann, bob]) {
      await storeFile(store, newFile(id, personId));
      await markLost(query, personId, id, newFile(id, personId).key);
    }

    await scrubFile(query, ann, id);

    expect(await readUnreportedLost(query, ann)).toEqual([
      { personId: ann, id, lostAt: expect.any(Date) },
    ]);

    await markLostReported(query, ann, id);

    expect(await readUnreportedLost(query)).toEqual([
      { personId: bob, id, lostAt: expect.any(Date) },
    ]);
  });
});
