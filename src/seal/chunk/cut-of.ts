import { chunkLength, cutWindow } from "./constants";
import type { Cut } from "./types";

const spaces = new Set([0x20, 0x09, 0x0a, 0x0d]);

const sigma = 0x03a3;

// A case-ignorable cased letter is skipped by the final-sigma scan, so it does not stop it.
const casedLetter = /^(?!\p{Case_Ignorable})\p{Cased}$/u;

const isHigh = (unit: number) => unit >= 0xd800 && unit <= 0xdbff;

const isLow = (unit: number) => unit >= 0xdc00 && unit <= 0xdfff;

const splitsPair = (text: string, at: number) =>
  isHigh(text.charCodeAt(at - 1)) && isLow(text.charCodeAt(at));

const pointBefore = (text: string, at: number) =>
  splitsPair(text, at - 1) ? text.codePointAt(at - 2) : text.charCodeAt(at - 1);

const isCutLetter = (point: number | undefined) =>
  point !== undefined && point !== sigma && casedLetter.test(String.fromCodePoint(point));

export function cutOf(text: string, start: number): Cut {
  const end = start + chunkLength;
  const from = end - cutWindow;

  for (let at = end; at > from; at -= 1) {
    if (spaces.has(text.charCodeAt(at - 1))) return { end: at, kind: "space" };
  }

  for (let at = end; at > from; at -= 1) {
    if (splitsPair(text, at)) continue;

    if (isCutLetter(pointBefore(text, at)) && isCutLetter(text.codePointAt(at))) {
      return { end: at, kind: "cased" };
    }
  }

  return { end: splitsPair(text, end) ? end - 1 : end, kind: "text-cut-plain" };
}
