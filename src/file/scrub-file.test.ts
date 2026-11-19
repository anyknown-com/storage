import { describe, expect, it } from "vitest";
import { ann, database, newFile, storeFile } from "./fixture";
import { readFile } from "./read-file";
import { scrubFile } from "./scrub-file";

const id = "00000000-0000-0000-0000-0000000000f1";

const marker = `select name, key, media_type as "mediaType", size, width, height,
  purge_pending as "purgePending", purged_at is not null as purged from file where id = $1`;

describe("scrubFile", () => {
  it("clears the row to a marker, also when run twice", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(id));
    await scrubFile(query, ann, id);
    await scrubFile(query, ann, id);

    expect(await query(marker, [id])).toEqual([
      {
        name: null,
        key: null,
        mediaType: null,
        size: null,
        width: null,
        height: null,
        purgePending: true,
        purged: true,
      },
    ]);
    expect(await readFile(store, ann, id)).toBeNull();
  });
});
