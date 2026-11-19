import { describe, expect, it } from "vitest";
import { applySignal } from "../apply-signal/apply-signal";
import { addBus, addOrders, ann, bob, bus, database, orders } from "../apply-signal/fixture";
import { readSignalReports } from "./read-signal-reports";

describe("readSignalReports", () => {
  it("returns one signal's reports, newest first, past 300 rows of others", async () => {
    const query = await database();

    await applySignal(query, addBus, { id: crypto.randomUUID() });
    await applySignal(query, addOrders, { id: crypto.randomUUID() });
    await query(
      `insert into thread (person_id, seq, id, kind, body)
       select $1, 2 + n, gen_random_uuid(), 'report',
         jsonb_build_object('signalId', case when n <= 2 then $2 else $3 end, 'text', n::text)
       from generate_series(1, 302) as n`,
      [ann, bus, orders],
    );

    const reports = await readSignalReports(query, ann, bus, 5);

    expect(reports.map(({ seq, body }) => [seq, body])).toEqual([
      [4, { signalId: bus, text: "2" }],
      [3, { signalId: bus, text: "1" }],
    ]);
    expect((await readSignalReports(query, ann, bus, 5, 4)).map(({ seq }) => seq)).toEqual([3]);
    expect(await readSignalReports(query, bob, bus, 5)).toEqual([]);
  });
});
