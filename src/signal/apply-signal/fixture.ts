import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import { expectSealed } from "../../seal/expect-sealed";
import type { Store } from "../../store";
import { checkedStore } from "../../thread/fixture";
import { sealBody } from "../../thread/seal-body";
import type { SignalChange, SignalContent, SignalHook } from "../signal";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const run = "00000000-0000-0000-0000-0000000000c1";

export const bus = "00000000-0000-0000-0000-0000000000d1";

export const orders = "00000000-0000-0000-0000-0000000000d2";

export const hook: SignalHook = {
  hash: "a".repeat(64),
  secret: new Uint8Array([1, 2, 3]),
  iv: new Uint8Array(12).fill(7),
  keyId: "k1",
};

export function busSignal(signal: Partial<SignalContent> = {}): SignalContent {
  return {
    id: bus,
    kind: "time",
    title: "上班日 7:40",
    summary: "告訴你 307 的進站時間",
    instruction: "上班日 7:40 查 307 的進站時間告訴我。",
    spec: { kind: "time", cron: ["40 7 * * 1-5"] },
    scope: "none",
    model: null,
    ...signal,
  };
}

export const addBus: SignalChange = {
  op: "add",
  personId: ann,
  by: "ai",
  signal: busSignal(),
  nextAt: new Date("2026-11-20T23:40:00Z"),
  cursor: null,
  hook: null,
};

export const addOrders: SignalChange = {
  op: "add",
  personId: ann,
  by: "ai",
  signal: busSignal({
    id: orders,
    kind: "hook",
    title: "新訂單",
    summary: "整理成一句話告訴你",
    instruction: "有人呼叫，就把內容整理成一句話告訴你。",
    spec: { kind: "hook" },
  }),
  nextAt: null,
  cursor: null,
  hook,
};

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);
  onTestFinished(() => expectSealed(query, "signal"));

  return checkedStore(query);
}

export async function insertFire(store: Store, signalId: string, cause: string): Promise<string> {
  const body = await sealBody(store, ann, "fire", {
    signalId,
    cause,
    at: new Date().toISOString(),
  });

  const [fire] = await store.query<{ id: string }>(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, coalesce(max(seq), 0) + 1, gen_random_uuid(), 'fire', $2::jsonb
     from thread where person_id = $1
     returning id`,
    [ann, JSON.stringify(body)],
  );

  return fire?.id ?? "";
}

export async function insertReport({ query }: Store, signalId: string, fireIds: string[]) {
  await query(
    `insert into thread (person_id, seq, id, kind, body)
     select $1, coalesce(max(seq), 0) + 1, gen_random_uuid(), 'report',
       jsonb_build_object('signalId', $2::text, 'outcome', 'told', 'fireIds', $3::jsonb)
     from thread where person_id = $1`,
    [ann, signalId, JSON.stringify(fireIds)],
  );
}
