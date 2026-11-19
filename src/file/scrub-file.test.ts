import { describe, expect, it } from "vitest";
import { applyMemory } from "../memory/apply-memory/apply-memory";
import {
  bus,
  database as memoryDatabase,
  note,
  prompt,
  script,
} from "../memory/apply-memory/fixture";
import type { MemoryChange } from "../memory/memory";
import { ann, database, newFile, storeFile } from "./fixture";
import { readFile } from "./read-file";
import { scrubFile } from "./scrub-file";

const id = "00000000-0000-0000-0000-0000000000f1";

const marker = `select name, key, media_type as "mediaType", size, width, height,
  purge_pending as "purgePending", purged_at is not null as purged from file where id = $1`;

const linked: MemoryChange = {
  action: "add",
  personId: ann,
  by: "ai",
  memory: note(bus),
  files: [
    { fileId: prompt, kind: "reference" },
    { fileId: script, kind: "program" },
  ],
};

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

  it("removes the file's memory links in the same statement", async () => {
    const store = await memoryDatabase();

    await applyMemory(store, linked, { id: crypto.randomUUID() });
    await scrubFile(store.query, ann, prompt);

    expect(await store.query(`select file_id as "fileId" from memory_file`)).toEqual([
      { fileId: script },
    ]);
  });
});
