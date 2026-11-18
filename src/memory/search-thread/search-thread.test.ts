import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { ann, bob, database } from "../apply-memory/fixture";
import { searchThread } from "./search-thread";

async function row(query: Query, personId: string, kind: string, text: string) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     values ($1, (select coalesce(max(seq), 0) + 1 from thread where person_id = $1),
       gen_random_uuid(), $2, $3::jsonb)`,
    [personId, kind, JSON.stringify({ text })],
  );
}

describe("searchThread", () => {
  it("counts the input, response and result rows with any term and returns the newest", async () => {
    const query = await database();

    await row(query, ann, "response", "好，公車看 307");
    await row(query, ann, "result", "查了 306 的時刻");
    await row(query, ann, "question", "公車？");
    await row(query, ann, "response", "今天天氣");
    await row(query, bob, "input", "公車");

    const found = await searchThread(query, ann, ["公車", "306"], 2);

    expect(found.count).toBe(3);
    expect(found.rows.map(({ seq, kind }) => ({ seq, kind }))).toEqual([
      { seq: 4, kind: "result" },
      { seq: 3, kind: "response" },
    ]);
  });

  it("matches % and _ as themselves and finds nothing for no term", async () => {
    const query = await database();

    await row(query, ann, "input", "100%");
    await row(query, ann, "input", "a_b");

    expect((await searchThread(query, ann, ["0%"], 20)).rows).toMatchObject([{ seq: 3 }]);
    expect((await searchThread(query, ann, ["a_b"], 20)).rows).toMatchObject([{ seq: 4 }]);
    expect(await searchThread(query, ann, ["x_b"], 20)).toEqual({ count: 0, rows: [] });
    expect(await searchThread(query, ann, [], 20)).toEqual({ count: 0, rows: [] });
  });
});
