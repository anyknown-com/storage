import { textCutMarker, textLimit } from "../seal";
import type { ThreadKind } from "./row";

const cutKinds: ReadonlySet<ThreadKind> = new Set(["response", "result"]);

const cutKeys = ["text", "thinking"] as const;

const isHigh = (unit: number) => unit >= 0xd800 && unit <= 0xdbff;

const cut = (text: string) => {
  const end = textLimit - textCutMarker.length;

  return text.slice(0, isHigh(text.charCodeAt(end - 1)) ? end - 1 : end) + textCutMarker;
};

const isBody = (body: unknown): body is Record<string, unknown> =>
  typeof body === "object" && body !== null && !Array.isArray(body);

export function cutAtLimit(personId: string, kind: ThreadKind, body: unknown): unknown {
  if (!cutKinds.has(kind) || !isBody(body)) return body;

  let bounded = body;

  for (const key of cutKeys) {
    const text = body[key];

    if (typeof text !== "string" || text.length <= textLimit) continue;

    bounded = { ...bounded, [key]: cut(text) };
    // oxlint-disable-next-line no-console -- storage has no log helper; same line shape as loop's log
    console.warn(JSON.stringify({ code: "text-cut-at-limit", personId, kind, key }));
  }

  return bounded;
}
