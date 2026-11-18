import { describe, expect, it } from "vitest";
import { ann, bob, database, newFile } from "./fixture";
import { insertFile } from "./insert-file";

const id = "00000000-0000-0000-0000-0000000000f1";

describe("insertFile", () => {
  it("stores a new file and says it won", async () => {
    const query = await database();

    expect(await insertFile(query, newFile(id))).toEqual({
      file: {
        id,
        name: "IMG_2231.heic",
        key: `${ann}/${id}/attempt-1`,
        mediaType: "image/heic",
        size: 3_100_000,
        width: 4032,
        height: 3024,
        inputSeq: null,
        createdAt: expect.any(Date),
      },
      won: true,
    });
  });

  it("returns the first row and says it lost when the id is known", async () => {
    const query = await database();
    const first = await insertFile(query, newFile(id));

    const second = await insertFile(query, {
      ...newFile(id),
      key: `${ann}/${id}/attempt-2`,
      size: 10,
    });

    expect(second).toEqual({ file: first.file, won: false });
    expect((await insertFile(query, newFile(id, bob))).won).toBe(true);
  });
});
