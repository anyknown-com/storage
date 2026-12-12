import { describe, expect, it } from "vitest";
import { action, addThreadRow, ann, app, database, file } from "./fixture";
import { liveKeysOf } from "./live-keys-of";

const attempt = "00000000-0000-0000-0000-0000000000e1";

const other = "00000000-0000-0000-0000-0000000000e2";

const sha = "a".repeat(64);

const [blob, otherBlob] = [`apps/${app}/${attempt}/${sha}`, `apps/${app}/${other}/${sha}`];

const publishQuestion = {
  action: { tool: "app_publish", args: { app, manifest: { files: [{ key: blob }] } } },
};

describe("liveKeysOf", () => {
  it("answers a file's key and the objects derived from it, not another attempt's key", async () => {
    const query = await database();

    await query(
      `insert into file (person_id, id, name, key, media_type, size)
      values ($1, $2, 'a.txt', $3, 'text/plain', 1)`,
      [ann, file, `${ann}/${file}/${attempt}`],
    );

    const keys = [`${ann}/${file}/${attempt}`, `${ann}/${file}/words.json`];

    expect(
      (
        await liveKeysOf(query, [...keys, `${ann}/${file}/${other}`, `${ann}/${other}/words.json`])
      ).toSorted(),
    ).toEqual(keys.toSorted());
  });

  it("answers a blob a version's manifest names", async () => {
    const query = await database();

    await query(
      `insert into app (id, person_id, slug, title, version) values ($1, $2, 'one', 'One', 1)`,
      [app, ann],
    );
    await query(
      `insert into app_version (app_id, version, manifest, note) values ($1, 1, $2, 'first')`,
      [app, JSON.stringify(publishQuestion.action.args.manifest)],
    );

    expect(await liveKeysOf(query, [blob, otherBlob])).toEqual([blob]);
  });

  it("answers a blob of an open publish question until it is answered", async () => {
    const query = await database();
    const question = await addThreadRow(query, "question", publishQuestion);

    expect(await liveKeysOf(query, [blob, otherBlob])).toEqual([blob]);

    await addThreadRow(query, "answer", { target: question });

    expect(await liveKeysOf(query, [blob])).toEqual([]);
  });

  it("answers the archive a workspace's backup names", async () => {
    const query = await database();

    const named = `workspaces/${ann}/main/${attempt}/${attempt}.tar.zst`;

    await query(
      `insert into workspace (person_id, scope, backup, revision)
      values ($1, 'main', $2, gen_random_uuid())`,
      [ann, JSON.stringify({ id: attempt, key: named })],
    );

    expect(
      await liveKeysOf(query, [named, `workspaces/${ann}/main/${other}/${attempt}.tar.zst`]),
    ).toEqual([named]);
  });

  it("answers a search snapshot key a row of the person names, in any state", async () => {
    const query = await database();
    const [named, unnamed] = [`${ann}/search/${attempt}`, `${ann}/search/${file}`];

    await query(
      `insert into search_snapshot (person_id, key, to_seq, fingerprint, search_epoch, units, rows, size, state)
      select id, $2, 1, 'f1', search_epoch, 1, 1, 1, 'retired' from person where id = $1`,
      [ann, named],
    );

    expect(await liveKeysOf(query, [named, unnamed])).toEqual([named]);
  });

  it("answers the shot key a feedback row of the person names", async () => {
    const query = await database();

    const [named, unnamed] = [
      `${ann}/feedback/${attempt}/${sha}.png`,
      `${ann}/feedback/${other}/${sha}.png`,
    ];

    await query(
      `insert into feedback (person_id, id, text, screen, version, build, shot_key)
      values ($1, $2, 'sealed', '{}', '0.8.1', '61', $3)`,
      [ann, attempt, named],
    );

    expect(await liveKeysOf(query, [named, unnamed])).toEqual([named]);
  });

  it("answers an action's output key and a push manifest key an action or question names", async () => {
    const query = await database();
    const output = `actions/${ann}/${action}/${other}`;
    const manifest = `actions/${ann}/${action}.objects.json`;
    const asked = `actions/${ann}/${other}.objects.json`;

    await addThreadRow(query, "action", {
      actionId: action,
      args: { manifestKey: manifest },
      outputKey: output,
    });
    await addThreadRow(query, "question", { action: { id: other, args: { manifestKey: asked } } });

    expect(
      (
        await liveKeysOf(query, [
          output,
          manifest,
          asked,
          `actions/${ann}/${other}`,
          `actions/${ann}/${action}/${file}`,
        ])
      ).toSorted(),
    ).toEqual([output, manifest, asked].toSorted());
  });

  it("answers a push manifest only while its question is open or its action has not ended", async () => {
    const query = await database();
    const manifest = `actions/${ann}/${action}.objects.json`;
    const args = { manifestKey: manifest };
    const question = await addThreadRow(query, "question", { action: { id: action, args } });

    expect(await liveKeysOf(query, [manifest])).toEqual([manifest]);

    await addThreadRow(query, "answer", { target: question });

    expect(await liveKeysOf(query, [manifest])).toEqual([]);

    await addThreadRow(query, "action", { actionId: action, args, state: "pending" });

    expect(await liveKeysOf(query, [manifest])).toEqual([manifest]);

    await addThreadRow(query, "action", { actionId: action, args, state: "done" });

    expect(await liveKeysOf(query, [manifest])).toEqual([]);
  });

  it("answers nothing for keys outside every place", async () => {
    const query = await database();

    expect(
      await liveKeysOf(query, ["", "deleted/keys/1", `apps/not-an-id/${sha}`, "a/b/c/d"]),
    ).toEqual([]);
  });
});
