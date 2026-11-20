import { describe, expect, it } from "vitest";
import { chunkLength as n, NotAChunkError, openChunks, sealChunks } from ".";
import { type Json, openText, sealText } from "../text";
import { randomTextKey, textKeysOf } from "../text/fixture";

const ann = "6f1c0d2e-4b7a-4c1e-9a3b-2d5e8f7a1c90";

const line = "公車 ΑΣ İß\tline\n";

const textOf = (length: number) => line.repeat(Math.ceil(length / line.length)).slice(0, length);

async function codec() {
  const keys = textKeysOf(1, { 1: await randomTextKey() });

  return {
    seal: (value: Json) => sealText(keys, ann, value),
    open: (token: string) => openText(keys, ann, token),
  };
}

describe("sealChunks and openChunks", () => {
  it("make a round trip on empty, 1, N-1, N, N+1 and 3N+7 units", async () => {
    const { seal, open } = await codec();

    for (const [length, count] of [
      [0, 1],
      [1, 1],
      [n - 1, 1],
      [n, 1],
      [n + 1, 2],
      [3 * n + 7, 4],
    ] as const) {
      const text = textOf(length);
      const tokens = await sealChunks(text, seal);

      expect(tokens).toHaveLength(count);
      expect(await openChunks(tokens, open)).toBe(text);
    }
  });

  it("makes a round trip on a 1,000,000-unit text in 4 chunks", async () => {
    const { seal, open } = await codec();
    const text = textOf(1_000_000);
    const tokens = await sealChunks(text, seal);

    expect(tokens).toHaveLength(4);
    expect(await openChunks(tokens, open)).toBe(text);
  });

  it("makes a round trip with an emoji at the boundary", async () => {
    const { seal, open } = await codec();
    const text = `${"-".repeat(n - 1)}😀${"-".repeat(10)}`;

    expect(await openChunks(await sealChunks(text, seal), open)).toBe(text);
  });

  it("opens each token alone", async () => {
    const { seal, open } = await codec();
    const text = textOf(3 * n + 7);
    const tokens = await sealChunks(text, seal);
    const chunks = await Promise.all(tokens.map((token) => open(token)));

    expect(chunks.map((chunk) => (chunk as Json[]).slice(0, 2))).toEqual([
      [0, 4],
      [1, 4],
      [2, 4],
      [3, 4],
    ]);
    expect(chunks.map((chunk) => (chunk as Json[])[2]).join("")).toBe(text);
  });

  it("refuses a dropped, added, swapped or duplicated token", async () => {
    const { seal, open } = await codec();
    const tokens = await sealChunks(textOf(3 * n + 7), seal);
    const [other] = await sealChunks(textOf(n + 1), seal);
    const [t0 = "", t1 = "", t2 = "", t3 = ""] = tokens;

    for (const broken of [
      [t0, t1, t2],
      [t0, t1, t2, t3, other ?? ""],
      [t0, t2, t1, t3],
      [t0, t1, t1, t3],
      [t0, t0, t1, t2, t3],
      [],
    ]) {
      await expect(openChunks(broken, open)).rejects.toBeInstanceOf(NotAChunkError);
    }
  });

  it("refuses a tampered token and a token that does not hold a chunk", async () => {
    const { seal, open } = await codec();
    const [token = ""] = await sealChunks("公車", seal);
    const last = token.at(-2) === "A" ? "B" : "A";
    const tampered = `${token.slice(0, -2)}${last}${token.at(-1)}`;

    await expect(openChunks([tampered], open)).rejects.toMatchObject({ name: "OperationError" });
    await expect(openChunks([await seal("公車")], open)).rejects.toBeInstanceOf(NotAChunkError);
    await expect(openChunks([await seal([0, 1, 7])], open)).rejects.toBeInstanceOf(NotAChunkError);
  });
});
