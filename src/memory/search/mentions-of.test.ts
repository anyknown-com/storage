import { describe, expect, it } from "vitest";
import type { ThreadRow } from "../../thread/row";
import { ann } from "../apply-memory/fixture";
import { mentionsOf } from "./mentions-of";

const row = (seq: number, text: string): ThreadRow => ({
  personId: ann,
  seq,
  id: crypto.randomUUID(),
  kind: "response",
  itemId: null,
  subThreadId: null,
  runId: null,
  model: null,
  body: { text },
  createdAt: new Date(0),
});

describe("mentionsOf", () => {
  it("counts the rows with any term and returns the newest", () => {
    const rows = [
      row(1, "以後公車都看 307 就好"),
      row(3, "好，公車看 307"),
      row(4, "查了 306 的時刻"),
      row(6, "今天天氣"),
    ];

    const found = mentionsOf(rows, ["公車", "306"], 2);

    expect(found.count).toBe(3);
    expect(found.rows.map(({ seq }) => seq)).toEqual([4, 3]);
  });

  it("matches % and _ as themselves and finds nothing for no term", () => {
    const rows = [row(3, "100%"), row(4, "a_b")];

    expect(mentionsOf(rows, ["0%"], 20).rows).toMatchObject([{ seq: 3 }]);
    expect(mentionsOf(rows, ["a_b"], 20).rows).toMatchObject([{ seq: 4 }]);
    expect(mentionsOf(rows, ["x_b"], 20)).toEqual({ count: 0, rows: [] });
    expect(mentionsOf(rows, [], 20)).toEqual({ count: 0, rows: [] });
  });
});
