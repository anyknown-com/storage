import { describe, expect, it } from "vitest";
import { ann, bob, database, insertIntended, intend, intents, newFile } from "./fixture";
import { insertFile } from "./insert-file";
import { readFile } from "./read-file";
import { scrubFile } from "./scrub-file";

const id = "00000000-0000-0000-0000-0000000000f1";

const attempt = (name: string) => ({ ...newFile(id), key: `${ann}/${id}/${name}` });

describe("insertFile", () => {
  it("stores a new file, consumes its intent and says it won", async () => {
    const { query, store } = await database();

    expect(await insertIntended(store, newFile(id))).toEqual({
      answer: "won",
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
    });
    expect(await intents(query)).toEqual([]);
  });

  it("says won again for its own row when run twice", async () => {
    const { store } = await database();
    const first = await insertIntended(store, newFile(id));

    expect(await insertFile(store, newFile(id))).toEqual(first);
  });

  it("returns the other attempt's row and says it lost when the id is known", async () => {
    const { store } = await database();
    const first = await insertIntended(store, newFile(id));

    expect(await insertIntended(store, { ...attempt("attempt-2"), size: 10 })).toEqual({
      ...first,
      answer: "lost",
    });
    expect((await insertIntended(store, newFile(id, bob))).answer).toBe("won");
  });

  it("writes nothing when its intent is already revoked", async () => {
    const { query, store } = await database();

    await intend(query, newFile(id));
    await query("delete from pending_bytes");

    expect(await insertFile(store, newFile(id))).toEqual({ answer: "no-intent" });
    expect(await readFile(store, ann, id)).toBeNull();
  });

  it("writes nothing for a revoked attempt and keeps the intent of the next one", async () => {
    const { query, store } = await database();

    await intend(query, attempt("a"));
    await query("delete from pending_bytes where key = $1", [attempt("a").key]);
    await intend(query, attempt("b"));

    expect(await insertFile(store, attempt("a"))).toEqual({ answer: "no-intent" });
    expect(await readFile(store, ann, id)).toBeNull();
    expect(await intents(query)).toEqual([attempt("b").key]);
  });

  it("answers gone for a purged id", async () => {
    const { query, store } = await database();

    await insertIntended(store, newFile(id));
    await scrubFile(query, ann, id);

    expect(await insertIntended(store, attempt("attempt-2"))).toEqual({ answer: "gone" });
  });
});
