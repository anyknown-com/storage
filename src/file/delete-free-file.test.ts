import { describe, expect, it } from "vitest";
import { deleteFreeFile } from "./delete-free-file";
import { ann, attach, bob, database, newFile, storeFile } from "./fixture";
import { readFile } from "./read-file";

const free = "00000000-0000-0000-0000-0000000000f1";
const sent = "00000000-0000-0000-0000-0000000000f2";
const memory = "00000000-0000-0000-0000-0000000000d1";

describe("deleteFreeFile", () => {
  it("deletes a free file and returns its key", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(free));

    expect(await deleteFreeFile(query, ann, free)).toEqual({ key: `${ann}/${free}/attempt-1` });
    expect(await readFile(store, ann, free)).toBeNull();
  });

  it("refuses an attached file and keeps it", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(sent));
    await attach(query, 1, [sent]);

    expect(await deleteFreeFile(query, ann, sent)).toBe("attached");
    expect(await readFile(store, ann, sent)).not.toBeNull();
  });

  it("refuses a file of a memory and keeps it", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(free));
    await attach(query, 1, []);
    await query(
      `insert into memory (person_id, id, read, title, source, scope_by, read_by, state, seq)
       values ($1, $2, 'search', '參考', 'person', 'person', 'person', 'live', 1)`,
      [ann, memory],
    );
    await query(
      "insert into memory_file (person_id, memory_id, file_id, kind) values ($1, $2, $3, 'reference')",
      [ann, memory, free],
    );

    expect(await deleteFreeFile(query, ann, free)).toBe("attached");
    expect(await readFile(store, ann, free)).not.toBeNull();
  });

  it("tells none for an unknown or foreign id", async () => {
    const { query, store } = await database();

    await storeFile(store, newFile(free));

    expect(await deleteFreeFile(query, bob, free)).toBe("none");
    expect(await deleteFreeFile(query, ann, sent)).toBe("none");
  });
});
