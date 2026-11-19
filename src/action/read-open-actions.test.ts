import { describe, expect, it } from "vitest";
import { actionBody, ann, appended, bob, database } from "./fixture";
import { readOpenActions } from "./read-open-actions";

const mail = "mail-1";
const push = "push-1";
const event = "event-1";

describe("readOpenActions", () => {
  it("returns the newest row of each action whose newest row is pending or sending", async () => {
    const query = await database();

    await appended(query, ann, "action", {
      ...actionBody(mail, "pending"),
      at: "2026-11-19T08:00:00Z",
    });
    await appended(query, ann, "action", actionBody(push, "pending"));
    await appended(query, ann, "action", actionBody(event, "pending"));
    await appended(query, ann, "action", actionBody(push, "sending"));
    await appended(query, ann, "action", actionBody(event, "sending"));
    await appended(query, ann, "action", actionBody(event, "done"));
    await appended(query, bob, "action", actionBody("bob-1", "pending"));

    const open = await readOpenActions(query, ann);

    expect(open.map(({ body }) => [body.actionId, body.state])).toEqual([
      [mail, "pending"],
      [push, "sending"],
    ]);
    expect(open[0]).toMatchObject({
      kind: "action",
      body: { at: "2026-11-19T08:00:00Z" },
      createdAt: expect.any(Date),
    });
  });

  it("returns an action whose newest row is waiting, with no outcome yet", async () => {
    const query = await database();

    await appended(query, ann, "action", actionBody(mail, "waiting"));
    await appended(query, ann, "action", actionBody(push, "waiting"));
    await appended(query, ann, "action", { ...actionBody(push, "refused"), code: "stale" });

    const open = await readOpenActions(query, ann);

    expect(open.map(({ body }) => [body.actionId, body.state])).toEqual([[mail, "waiting"]]);
  });

  it("does not return an action whose newest row is done", async () => {
    const query = await database();

    await appended(query, ann, "action", actionBody(mail, "pending"));
    await appended(query, ann, "action", actionBody(mail, "sending"));
    await appended(query, ann, "action", actionBody(mail, "done"));

    expect(await readOpenActions(query, ann)).toEqual([]);
  });

  it("reads an open action under 300 newer rows", async () => {
    const query = await database();

    const pending = await appended(query, ann, "action", actionBody(mail, "pending"));

    await query(
      `insert into thread (person_id, seq, id, kind, body)
       select $1, $2::int + n, gen_random_uuid(), 'action',
         jsonb_build_object('actionId', 'done-' || n, 'state', 'done')
       from generate_series(1, 300) as n`,
      [ann, pending.seq],
    );

    expect((await readOpenActions(query, ann)).map(({ id }) => id)).toEqual([pending.id]);
  });
});
