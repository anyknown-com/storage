import { describe, expect, it } from "vitest";
import { chunkLength as n, cutOf, textChunksOf } from ".";

const plain = (length: number) => "-".repeat(length);

const lowered = (chunks: string[]) => chunks.map((chunk) => chunk.toLowerCase()).join("");

const randomOf = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;

  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);

  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const nearCut = ["Σ", "σ", "ς", "'", "́", "ͅ", "ʰ", "a", "Ω", "İ", "ß", "ẞ", "-", "😀"];

describe("textChunksOf", () => {
  it("keeps a text of at most N code units as one chunk", () => {
    expect(textChunksOf("")).toEqual([""]);
    expect(textChunksOf("a")).toEqual(["a"]);
    expect(textChunksOf(plain(n - 1))).toHaveLength(1);
    expect(textChunksOf(plain(n))).toHaveLength(1);
    expect(textChunksOf(plain(n + 1)).map((chunk) => chunk.length)).toEqual([n, 1]);
  });

  it("cuts after the last whitespace in the window", () => {
    const text = `${"a".repeat(n - 10)}\t${"b".repeat(4)}\n${"c".repeat(100)}`;

    expect(cutOf(text, 0)).toEqual({ end: n - 4, kind: "space" });
    expect(cutOf(` ${plain(n + 10)}`, 0)).toEqual({ end: n, kind: "text-cut-plain" });
  });

  it("cuts between two cased letters when the window has no whitespace", () => {
    expect(cutOf(`${plain(n - 10)}ab${plain(100)}`, 0)).toEqual({ end: n - 9, kind: "cased" });
    expect(cutOf(`${plain(n - 3)}𐐀𐐀${plain(10)}`, 0)).toEqual({ end: n - 1, kind: "cased" });
  });

  it("never cuts next to a Σ or a case-ignorable letter", () => {
    expect(cutOf(`${plain(n - 10)}aΣb${plain(100)}`, 0).kind).toBe("text-cut-plain");
    expect(cutOf(`${plain(n - 10)}aʰbͅc${plain(100)}`, 0).kind).toBe("text-cut-plain");
  });

  it("cuts at N otherwise, and before N when N splits a surrogate pair", () => {
    expect(cutOf(plain(n + 100), 0)).toEqual({ end: n, kind: "text-cut-plain" });

    const text = `${plain(n - 1)}😀${plain(10)}`;
    const chunks = textChunksOf(text);

    expect(cutOf(text, 0)).toEqual({ end: n - 1, kind: "text-cut-plain" });
    expect(chunks.map((chunk) => chunk.length)).toEqual([n - 1, 12]);
    expect(chunks[1]?.startsWith("😀")).toBe(true);
    expect(chunks.join("")).toBe(text);
  });

  it("keeps every chunk at most N and every surrogate pair whole", () => {
    const random = randomOf(7);

    const units = Array.from({ length: 3 * n + 7 }, () =>
      random() < 0.5 ? "😀" : (nearCut[Math.floor(random() * nearCut.length)] ?? "-"),
    );

    const text = units.join("").slice(0, 3 * n + 7);
    const chunks = textChunksOf(text);

    expect(chunks.join("")).toBe(text);

    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(n);
      expect(chunk).not.toMatch(/\p{Surrogate}/u);
    }
  });

  it("cuts a 1,000,000-unit text in 4 chunks", () => {
    const text = "word ".repeat(200_000);
    const chunks = textChunksOf(text);

    expect(chunks).toHaveLength(4);
    expect(chunks.join("")).toBe(text);
  });

  it("lowers each chunk to the lowering of the whole for İ, ß and Σ", () => {
    const texts = [
      `${plain(n - 10)}ΑΣ ΑΣΑ${plain(100)}`,
      `${plain(n - 10)}ΑΣ'ΒΓ${plain(100)}`,
      `${plain(n - 5)}İİİ${plain(100)}`,
      `${plain(n - 5)}ẞßẞ${plain(100)}`,
      `${plain(n - 10)}Σ́Β Σ${plain(100)}`,
    ];

    for (const text of texts) {
      expect(cutOf(text, 0).kind).not.toBe("text-cut-plain");
      expect(lowered(textChunksOf(text))).toBe(text.toLowerCase());
    }
  });

  it("may lower a Σ next to a plain cut differently, as text-cut-plain accepts", () => {
    const text = `${plain(n - 2)}ΑΣΑ${plain(10)}`;

    expect(cutOf(text, 0)).toEqual({ end: n, kind: "text-cut-plain" });
    expect(lowered(textChunksOf(text))).not.toBe(text.toLowerCase());
  });

  it("lowers each chunk to the lowering of the whole for 2,000 random texts", () => {
    const random = randomOf(54);
    const kinds = { space: 0, cased: 0, "text-cut-plain": 0 };
    const differs: number[] = [];

    for (let index = 0; index < 2000; index += 1) {
      const letters = index % 2 === 0 ? [...nearCut, " ", "\n"] : nearCut;

      const tail = Array.from(
        { length: 4300 },
        () => letters[Math.floor(random() * letters.length)] ?? "-",
      );

      const text = plain(n - 4200) + tail.join("");
      const { kind } = cutOf(text, 0);

      kinds[kind] += 1;

      if (kind !== "text-cut-plain" && lowered(textChunksOf(text)) !== text.toLowerCase()) {
        differs.push(index);
      }
    }

    expect(differs).toEqual([]);
    expect(kinds.space).toBeGreaterThan(0);
    expect(kinds.cased).toBeGreaterThan(0);
  });
});
