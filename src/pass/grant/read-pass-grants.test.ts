import { describe, expect, it } from "vitest";
import type { Query } from "../../query";
import { proposePassUse } from "../use/propose-pass-use";
import { ann, bob, goal, item, passDatabase } from "./fixture";
import { grantKey } from "./grant-key";
import { insertPassGrant } from "./insert-pass-grant";
import { readPassGrants } from "./read-pass-grants";

type Ended = { createdAt: string; state: string; endedAt?: string; code?: string };

const actionOf = (n: number) => `00000000-0000-0000-0000-0000000000a${n}`;

async function useOf(query: Query, n: number, { createdAt, state, endedAt, code }: Ended) {
  const { recipient } = grantKey();

  await proposePassUse(query, {
    personId: ann,
    goalId: goal,
    actionId: actionOf(n),
    itemId: item,
    revision: 1,
    field: "password",
    kind: "auth",
    arguments: recipient as Record<string, unknown>,
  });

  await query(
    `update pass_use set created_at = $2, state = $3, ended_at = $4,
      claimed_at = case when $3 = 'proposed' then null else $2::timestamptz end,
      outcome = case when $5::text is null then null else jsonb_build_object('code', $5::text) end
    where action_id = $1`,
    [actionOf(n), createdAt, state, endedAt ?? null, code ?? null],
  );
}

describe("readPassGrants", () => {
  it("gives the grants of the person, newest first", async () => {
    const query = await passDatabase();
    const head = { method: "HEAD", url: "https://api.example.com/me" };
    const older = await insertPassGrant(query, grantKey());
    const newer = await insertPassGrant(query, grantKey({ recipient: head }));

    await insertPassGrant(query, grantKey({ personId: bob }));

    const grants = await readPassGrants(query, ann);

    expect(grants.map(({ id }) => id)).toEqual([newer.id, older.id]);

    expect(grants[0]).toEqual({
      id: newer.id,
      goalId: goal,
      itemId: item,
      revision: 1,
      field: "password",
      kind: "auth",
      recipient: head,
      unresolved: false,
      createdAt: expect.any(Date),
      useCount: 0,
      lastUsedAt: null,
    });
  });

  it("counts the sent uses proposed after the grant, with the newest end", async () => {
    const query = await passDatabase();
    const { id } = await insertPassGrant(query, grantKey());

    await query("update pass_grant set created_at = '2026-11-18T10:00:00Z' where id = $1", [id]);
    await useOf(query, 1, {
      createdAt: "2026-11-18T09:00:00Z",
      state: "done",
      endedAt: "2026-11-18T09:00:01Z",
    });
    await useOf(query, 2, {
      createdAt: "2026-11-18T11:00:00Z",
      state: "done",
      endedAt: "2026-11-18T11:00:01Z",
    });
    await useOf(query, 3, {
      createdAt: "2026-11-19T10:00:00Z",
      state: "failed",
      endedAt: "2026-11-19T10:02:00Z",
      code: "cf-10000",
    });
    await useOf(query, 4, {
      createdAt: "2026-11-19T11:00:00Z",
      state: "failed",
      endedAt: "2026-11-19T11:00:01Z",
      code: "egress-private-address",
    });
    await useOf(query, 5, { createdAt: "2026-11-19T12:00:00Z", state: "proposed" });

    const [grant] = await readPassGrants(query, ann);

    expect(grant).toMatchObject({
      id,
      useCount: 2,
      lastUsedAt: new Date("2026-11-19T10:02:00Z"),
    });
  });
});
