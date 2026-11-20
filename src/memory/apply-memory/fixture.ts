import { PGlite } from "@electric-sql/pglite";
import { onTestFinished } from "vitest";
import { newFile, storeFile } from "../../file/fixture";
import { migrate } from "../../migrate";
import { pgWireQuery } from "../../pg-wire-query";
import { expectSealed } from "../../seal/expect-sealed";
import type { Store } from "../../store";
import { checkedStore } from "../../thread/fixture";
import { sealBody } from "../../thread/seal-body";
import type { MemoryContent } from "../memory";

export const ann = "00000000-0000-0000-0000-000000000001";

export const bob = "00000000-0000-0000-0000-000000000002";

export const goal = "00000000-0000-0000-0000-0000000000b1";

export const restart = "00000000-0000-0000-0000-0000000000b2";

export const run = "00000000-0000-0000-0000-0000000000c1";

export const bus = "00000000-0000-0000-0000-0000000000d1";

export const busBoth = "00000000-0000-0000-0000-0000000000d2";

export const prompt = "00000000-0000-0000-0000-0000000000f1";

export const script = "00000000-0000-0000-0000-0000000000f2";

export const foreign = "00000000-0000-0000-0000-0000000000f3";

export function note(id: string, memory: Partial<MemoryContent> = {}): MemoryContent {
  return {
    id,
    scopeId: goal,
    read: "match",
    title: "只看 307",
    when: "報公車時",
    body: "",
    source: "ai",
    agreed: false,
    alwaysSeq: null,
    alwaysRev: null,
    scopeBy: "ai",
    readBy: "ai",
    fromSeq: 1,
    ...memory,
  };
}

export async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());
  const store = await checkedStore(query);
  const seal = (value: string) => store.vault.seal(ann, value);

  onTestFinished(() => expectSealed(query, "memory"));

  await migrate(query);
  await query("insert into person (id, email) values ($1, $2), ($3, $4)", [
    ann,
    "ann@example.com",
    bob,
    "bob@example.com",
  ]);
  await query(
    `insert into thread (person_id, seq, id, kind, body) values
       ($1, thread_next_seq($1), gen_random_uuid(), 'input', $2::jsonb),
       ($1, thread_next_seq($1), gen_random_uuid(), 'outline', '{}')`,
    [ann, JSON.stringify(await sealBody(store, ann, "input", { text: "以後公車都看 307 就好" }))],
  );
  await query(
    `insert into item (person_id, id, goal, title, owner, state, priority, rank, seq, state_at)
     values ($1, $2, true, $4, 'person', 'todo', 'normal', 'a0', 2, now()),
       ($1, $3, true, $5, 'person', 'doing', 'normal', 'a1', 2, now())`,
    [ann, goal, restart, await seal("日常"), await seal("anyknown 重來")],
  );
  await storeFile(store, { ...newFile(prompt), name: "prompt-template.md" });
  await storeFile(store, { ...newFile(script), name: "check-agents.sh" });
  await storeFile(store, newFile(foreign, bob));

  return store;
}
