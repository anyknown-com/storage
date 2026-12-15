import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { commitHistory } from "../history/commit-history";
import { memberPage, resolveHeader } from "../history/read-history";
import { migrate } from "../migrate";
import { pgWireQuery } from "../pg-wire-query";
import { readDataKeys } from "../person-key/read-data-keys";
import type { Query } from "../query";
import { testStore } from "../seal/test-store";
import type { Store } from "../store";
import { subscribe } from "../subscription/subscribe";
import { appendRow } from "../thread/append-row";
import { readLatest } from "../thread/read-latest";
import { adoptPerson } from "./adopt-person";
import { HasDataError, NotImportingError } from "./errors";
import { exportPerson, exportRows, movedCounts } from "./export-rows";
import { finishImport, importRows } from "./import-rows";
import { actAs, appRole, passRole, withLoopRoles } from "./loop-roles";
import { movedPassTables, movedTables } from "./moved-tables";

const local = "0c9a3f6e-2d41-4b8a-9e57-6a1b3c2d4e5f";
const signedUp = "00000000-0000-0000-0000-0000000000c1";
const bob = "00000000-0000-0000-0000-0000000000b0";
const parent = "00000000-0000-0000-0000-0000000000d1";
const child = "00000000-0000-0000-0000-0000000000d2";
const file = "00000000-0000-0000-0000-0000000000f1";
const memory = "00000000-0000-0000-0000-0000000000e1";
const app = "00000000-0000-0000-0000-0000000000a1";
const bobApp = "00000000-0000-0000-0000-0000000000a2";
const subThread = "00000000-0000-0000-0000-0000000000b1";
const note = "00000000-0000-0000-0000-0000000000c2";
const texts = ["公車 at nine", "second line", "third line"];

const key = (n: number, fill: number) => [
  n,
  `\\x${"0".repeat(95)}${fill}`,
  `\\x${"0".repeat(23)}${fill}`,
];

const seed = (id: string): [string, unknown[]][] => [
  [
    `insert into person_key (person_id, n, wrapped, iv, ring_key_id) values ($1, $2, $3, $4, 'local')`,
    [id, ...key(1, 1)],
  ],
  [
    `insert into item (person_id, id, parent_id, goal, title, owner, state, priority, rank, seq, state_at)
    values ($1, $2, null, true, 't1', 'person', 'todo', 'normal', 'a0', 1, now()),
      ($1, $3, $2, false, 't2', 'person', 'todo', 'normal', 'a1', 2, now())`,
    [id, parent, child],
  ],
  [`update thread set item_id = $2 where person_id = $1 and seq = 1`, [id, parent]],
  [
    `insert into sub_thread (person_id, id, title, kind, revision) values ($1, $2, 'side', 'task', gen_random_uuid())`,
    [id, subThread],
  ],
  [
    `insert into sub_agent_run (person_id, id, parent_sub_thread_id, title, prompt, status)
    values ($1, gen_random_uuid(), $2, 'r', 'p', 'done')`,
    [id, subThread],
  ],
  [
    `insert into thread (person_id, seq, id, kind, body, sub_thread_id)
    values ($1, thread_next_seq($1), gen_random_uuid(), 'fire', '{}', $2)`,
    [id, subThread],
  ],
  [
    `insert into file (person_id, id, name, key, media_type, size, input_seq)
    values ($1, $2, 'n', $3, 'image/png', 10, 1)`,
    [id, file, `${id}/${file}/a`],
  ],
  [
    `insert into memory (person_id, id, scope_id, read, title, source, scope_by, read_by, state, seq)
    values ($1, $2, $3, 'search', 'm', 'person', 'person', 'person', 'on', 2)`,
    [id, memory, parent],
  ],
  [
    `insert into memory_file (person_id, memory_id, file_id, kind) values ($1, $2, $3, 'source')`,
    [id, memory, file],
  ],
  [
    `insert into setting (person_id, name, value, version) values ($1, 'reply_language', '"v"', 1)`,
    [id],
  ],
  [
    `insert into statement (person_id, id, text, reading, patterns)
    values ($1, gen_random_uuid(), 't', '{"level": "ask"}', '"p"')`,
    [id],
  ],
  [
    `insert into signal (person_id, id, kind, title, summary, instruction, spec, scope, state, revision)
    values ($1, gen_random_uuid(), 'time', 's', 's', 's', '{"kind": "time"}', 'x', 'on', gen_random_uuid())`,
    [id],
  ],
  [
    `insert into signal_runs (person_id, id, signal_id, execution_mode, status, trigger_cause)
    select $1, gen_random_uuid(), id, 'sub_agent', 'ok', 'time' from signal where person_id = $1`,
    [id],
  ],
  [
    `insert into workspace (person_id, scope, revision) values ($1, 'main', gen_random_uuid())`,
    [id],
  ],
  [`insert into usage (owner, day, kind, amount) values ($1, current_date, 'ai', 4)`, [id]],
  [
    `insert into voice_use (person_id, day, kind, amount) values ($1, current_date, 'nova', 2)`,
    [id],
  ],
  [
    `insert into connection (person_id, provider, method, secret, iv, key_id, revision, hint, state, models, checked_at)
    values ($1, 'openai', 'key', '\\x0102', '\\x03', 'k1', gen_random_uuid(), 'sk-…', 'ok', '[]', now())`,
    [id],
  ],
  [
    `insert into app (id, person_id, slug, title, version) values ($2, $1, 'notes', 'Notes', 1)`,
    [id, app],
  ],
  [
    `insert into app_version (app_id, version, manifest, note) values ($1, 1, '{"a": [1]}', 'v1')`,
    [app],
  ],
  [
    `insert into app_comment (app_id, id, author, text, version) values ($1, gen_random_uuid(), $2, 'c', 1)`,
    [app, id],
  ],
  [
    `insert into app_receipt (person_id, frame_id, kind, app_id) values ($1, gen_random_uuid(), 'comment', $2)`,
    [id, app],
  ],
  [`insert into app_viewer (app_id, email) values ($1, 'cy@example.com')`, [app]],
  [
    `insert into search_snapshot (person_id, key, to_seq, fingerprint, search_epoch, units, rows, size, state)
    values ($1, $2, 3, 'f', gen_random_uuid(), 3, 3, 9, 'live')`,
    [id, `${id}/search/s1`],
  ],
  [
    `insert into note (person_id, id, title, preview, body, access, revision)
    values ($1, $2, 't', 'p', 'b', 'write', gen_random_uuid())`,
    [id, note],
  ],
  [
    `insert into note_change (person_id, id, note_id, seq, title_before, body_before)
    values ($1, gen_random_uuid(), $2, 1, 't0', 'b0')`,
    [id, note],
  ],
  [
    `insert into note_save_receipt (person_id, note_id, operation_id, base_rev, result_rev, request_seal)
    values ($1, $2, gen_random_uuid(), gen_random_uuid(), gen_random_uuid(), 'sealed-digest')`,
    [id, note],
  ],
];

const passItem = `insert into pass_item (person_id, id, revision, key_id, iv, card, name_key)
  values ($1, gen_random_uuid(), 1, 'k1', '\\x00', '\\x01', '\\x01')`;

async function database(): Promise<Store> {
  const query = pgWireQuery(new PGlite());

  await migrate(query);

  return testStore(query);
}

async function localStore(): Promise<Store> {
  const store = await database();

  await store.query(`insert into person (id, email) values ($1, 'local@anyknown.invalid')`, [
    local,
  ]);

  for (const text of texts)
    await appendRow(store, {
      personId: local,
      id: crypto.randomUUID(),
      kind: "input",
      body: { text },
    });

  for (const [statement, params] of seed(local)) await store.query(statement, params);

  await subscribe(store, {
    personId: local,
    id: "mail-main",
    owner: "main",
    filter: { sources: ["mail"], topic: "invoice" },
    delivery: "inject",
    limit: 20,
  });
  await store.query(
    `update thread_subscription set cursor = 2, revision = 3 where person_id = $1`,
    [local],
  );
  await commitHistory(store, local, 0, 0, { through: 3 }, [
    { id: "c-7f3a", atMs: 1000, kind: "keep", line: { text: "kept" }, members: ["e-10", "e-2"] },
  ]);

  return store;
}

async function cloudQuery(): Promise<Query> {
  const { query } = await database();

  await query(
    `insert into person (id, email, auth_user_id, terms_version, terms_at)
    values ($1, 'ann@example.com', 'user-ann', 3, now()), ($2, 'bob@example.com', 'user-bob', 3, now())`,
    [signedUp, bob],
  );
  await query(
    `insert into person_key (person_id, n, wrapped, iv, ring_key_id) values ($1, $2, $3, $4, 'cloud')`,
    [signedUp, ...key(1, 2)],
  );
  await query(
    `insert into app (id, person_id, slug, title, version) values ($1, $2, 'bobs', 'Bob', 1)`,
    [bobApp, bob],
  );

  return query;
}

async function move(from: Query, to: Query, signedIn: string) {
  const counts = await movedCounts(from, local);

  const keys = (await readDataKeys(from, local)).map((stored) => ({
    ...stored,
    ringKeyId: "cloud",
  }));

  await adoptPerson(to, { signedIn, person: await exportPerson(from, local), keys });

  for (const table of movedTables) {
    const rows = await exportRows(from, local, table);

    for (const row of rows) await importRows(to, local, table, [row]);
  }

  return finishImport(to, local, counts);
}

describe("move to cloud", () => {
  it("moves saved parents before their children without mixing identical ids across profiles", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    for (const profile of [app, bobApp]) {
      await from.query(
        "insert into browser_saved_profile (person_id, id, rev) values ($1, $2, 2)",
        [local, profile],
      );
      await from.query(
        `insert into browser_saved_item (person_id, profile_id, id, kind, parent_id, rank, rev, payload)
        values ($1, $2, $3, 'folder', null, 0, 1, 'sealed-parent'),
               ($1, $2, $4, 'bookmark', $3, 0, 2, 'sealed-child')`,
        [local, profile, child, parent],
      );
      await from.query(
        `insert into browser_saved_op (person_id, profile_id, op_id, request_digest, rev, result)
        values ($1, $2, $3, 'sealed-op', 2, 'applied')`,
        [local, profile, note],
      );
    }

    expect(await move(from.query, to, signedUp)).toMatchObject({ done: true, missing: [] });

    const rows = await exportRows(to, local, "browser_saved_item");

    expect(rows.map((entry) => [entry.profile_id, entry.kind])).toEqual([
      [app, "folder"],
      [bobApp, "folder"],
      [app, "bookmark"],
      [bobApp, "bookmark"],
    ]);
    expect(await exportRows(to, local, "browser_saved_op")).toHaveLength(2);
  });

  it("puts every row of the local person into the signed-up account under the local id", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    const finished = await move(from.query, to, signedUp);

    expect(finished).toMatchObject({ done: true, missing: [] });

    for (const table of movedTables)
      expect([table, await exportRows(to, local, table)]).toEqual([
        table,
        await exportRows(from.query, local, table),
      ]);

    const person = await exportPerson(from.query, local);
    const moved = await exportPerson(to, local);

    expect(moved).toEqual({
      ...person,
      email: "ann@example.com",
      auth_user_id: "user-ann",
      terms_version: "3",
      terms_at: moved.terms_at,
    });
    expect(await to(`select id from person order by id`)).toEqual([{ id: bob }, { id: local }]);
    expect((await readDataKeys(to, local)).map(({ n, ringKeyId }) => [n, ringKeyId])).toEqual([
      [1, "cloud"],
    ]);

    const read = await readLatest({ query: to, vault: from.vault }, local, 10, ["input"]);

    expect(read.map((row) => row.body)).toEqual(texts.map((text) => ({ text })));
  });

  it("refuses a second import into an account that has data", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await move(from.query, to, signedUp);

    const other = { ...(await exportPerson(from.query, local)), id: crypto.randomUUID() };

    await expect(adoptPerson(to, { signedIn: local, person: other, keys: [] })).rejects.toThrow(
      HasDataError,
    );
    await expect(
      adoptPerson(to, { signedIn: local, person: await exportPerson(from.query, local), keys: [] }),
    ).rejects.toThrow(HasDataError);
    await expect(importRows(to, local, "setting", [])).rejects.toThrow(NotImportingError);
  });

  it("refuses an account that already has data before any row moves", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await expect(move(from.query, to, bob)).rejects.toThrow(HasDataError);
    expect(await to(`select id from person order by id`)).toEqual([{ id: bob }, { id: signedUp }]);
  });

  it("drops rows of another person and gives a taken slug a suffix", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await to(`update app set slug = 'notes' where id = $1`, [bobApp]);
    await adoptPerson(to, {
      signedIn: signedUp,
      person: await exportPerson(from.query, local),
      keys: [],
    });

    const [stored] = await exportRows(from.query, local, "app");

    expect(
      await importRows(to, local, "app", [
        stored,
        { ...stored, id: crypto.randomUUID(), person_id: bob },
      ]),
    ).toBe(1);
    expect(await to(`select slug from app where person_id = $1`, [local])).toEqual([
      { slug: "notes-00000000" },
    ]);
  });

  it("moves a live search snapshot once", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await adoptPerson(to, {
      signedIn: signedUp,
      person: await exportPerson(from.query, local),
      keys: [],
    });

    const rows = await exportRows(from.query, local, "search_snapshot");

    expect(rows).toMatchObject([{ key: `${local}/search/s1`, state: "live" }]);
    expect((await movedCounts(from.query, local)).search_snapshot).toBe(1);
    expect(await importRows(to, local, "search_snapshot", rows)).toBe(1);
    expect(await importRows(to, local, "search_snapshot", rows)).toBe(1);
    expect(
      await importRows(to, local, "search_snapshot", [{ ...rows[0], key: `${local}/search/s2` }]),
    ).toBe(1);
    expect(await exportRows(to, local, "search_snapshot")).toEqual(rows);
  });

  it("moves a thread subscription with its cursor", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await adoptPerson(to, {
      signedIn: signedUp,
      person: await exportPerson(from.query, local),
      keys: [],
    });

    const rows = await exportRows(from.query, local, "thread_subscription");

    expect(rows).toMatchObject([{ id: "mail-main", delivery: "inject", cursor: 2, revision: 3 }]);
    expect((await movedCounts(from.query, local)).thread_subscription).toBe(1);
    expect(await importRows(to, local, "thread_subscription", rows)).toBe(1);
    expect(await importRows(to, local, "thread_subscription", rows)).toBe(1);
    expect(await exportRows(to, local, "thread_subscription")).toEqual(rows);
  });

  it("move preserves header, member order and recall id", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    expect(await move(from.query, to, signedUp)).toMatchObject({ done: true, missing: [] });
    expect((await movedCounts(from.query, local)).history_member).toBe(2);

    const moved = { query: to, vault: from.vault };

    expect(await resolveHeader(moved, local, 0, "c-7f")).toEqual({
      id: "c-7f3a",
      atMs: 1000,
      kind: "keep",
      line: { text: "kept" },
    });
    expect((await memberPage(moved, local, 0, "c-7f3a", null, 10)).items).toEqual([
      { ordinal: 0, entryId: "e-10" },
      { ordinal: 1, entryId: "e-2" },
    ]);
  });

  it("lets the first call run again after a cut before any row", async () => {
    const from = await localStore();
    const to = await cloudQuery();
    const person = await exportPerson(from.query, local);

    await adoptPerson(to, { signedIn: signedUp, person, keys: [] });
    await adoptPerson(to, { signedIn: local, person, keys: [] });

    expect(await to(`select importing from person where id = $1`, [local])).toEqual([
      { importing: true },
    ]);
  });

  it("gives the first success again to a repeated finish with the same counts", async () => {
    const from = await localStore();
    const to = await cloudQuery();
    const counts = await movedCounts(from.query, local);

    const finished = await move(from.query, to, signedUp);

    expect(finished).toMatchObject({ done: true, missing: [] });
    expect(await finishImport(to, local, counts)).toEqual(finished);
    await expect(
      finishImport(to, local, { ...counts, setting: counts.setting + 1 }),
    ).rejects.toThrow(NotImportingError);
  });

  it("refuses a finish on a person that never began an import", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await expect(finishImport(to, signedUp, await movedCounts(from.query, local))).rejects.toThrow(
      NotImportingError,
    );
  });
});

describe("move under the loop roles", () => {
  it("runs begin, rows and finish with only the grants of the app and pass roles", async () => {
    const from = await localStore();

    await from.query(passItem, [local]);

    const to = await cloudQuery();
    const counts = await movedCounts(from.query, local);

    const keys = (await readDataKeys(from.query, local)).map((stored) => ({
      ...stored,
      ringKeyId: "cloud",
    }));

    expect(counts).toMatchObject({ thread_item: 1, pass_item: 1 });

    await withLoopRoles(to);
    await actAs(to, appRole);
    await adoptPerson(to, {
      signedIn: signedUp,
      person: await exportPerson(from.query, local),
      keys,
    });

    for (const table of movedTables)
      for (const row of await exportRows(from.query, local, table))
        await importRows(to, local, table, [row]);

    await actAs(to, passRole);

    for (const table of movedPassTables)
      for (const row of await exportRows(from.query, local, table))
        await importRows(to, local, table, [row]);

    await actAs(to, appRole);

    expect(await finishImport(to, local, counts)).toMatchObject({ done: true, missing: [] });
  });

  it("refuses to adopt a person who holds only a Pass item and keeps the item", async () => {
    const from = await localStore();
    const to = await cloudQuery();

    await to(passItem, [signedUp]);
    await withLoopRoles(to);
    await actAs(to, appRole);

    await expect(
      adoptPerson(to, {
        signedIn: signedUp,
        person: await exportPerson(from.query, local),
        keys: [],
      }),
    ).rejects.toThrow(HasDataError);
    await expect(to(`delete from person_key where person_id = $1`, [signedUp])).rejects.toThrow(
      /permission denied/,
    );

    await to("reset role");

    expect(
      await to(`select count(*)::int as n from pass_item where person_id = $1`, [signedUp]),
    ).toEqual([{ n: 1 }]);
  });
});
