import { describe, expect, it } from "vitest";
import { deleteFreeFile } from "./delete-free-file";
import { ann, attach, bob, database, newFile } from "./fixture";
import { insertFile } from "./insert-file";
import { readFile } from "./read-file";

const free = "00000000-0000-0000-0000-0000000000f1";
const sent = "00000000-0000-0000-0000-0000000000f2";

describe("deleteFreeFile", () => {
  it("deletes a free file and returns its key", async () => {
    const query = await database();

    await insertFile(query, newFile(free));

    expect(await deleteFreeFile(query, ann, free)).toEqual({ key: `${ann}/${free}/attempt-1` });
    expect(await readFile(query, ann, free)).toBeNull();
  });

  it("refuses an attached file and keeps it", async () => {
    const query = await database();

    await insertFile(query, newFile(sent));
    await attach(query, 1, [sent]);

    expect(await deleteFreeFile(query, ann, sent)).toBe("attached");
    expect(await readFile(query, ann, sent)).not.toBeNull();
  });

  it("tells none for an unknown or foreign id", async () => {
    const query = await database();

    await insertFile(query, newFile(free));

    expect(await deleteFreeFile(query, bob, free)).toBe("none");
    expect(await deleteFreeFile(query, ann, sent)).toBe("none");
  });
});
