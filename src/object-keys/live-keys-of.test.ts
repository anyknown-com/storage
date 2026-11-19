import { describe, expect, it } from "vitest";
import { action, addThreadRow, ann, app, database, file } from "./fixture";
import { liveKeysOf } from "./live-keys-of";

const attempt = "00000000-0000-0000-0000-0000000000e1";

const other = "00000000-0000-0000-0000-0000000000e2";

const [sha, otherSha] = ["a".repeat(64), "b".repeat(64)];

const publishQuestion = {
  action: { tool: "app_publish", args: { app, manifest: { files: [{ sha256: sha }] } } },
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

    expect(await liveKeysOf(query, [`apps/${app}/${sha}`, `apps/${app}/${otherSha}`])).toEqual([
      `apps/${app}/${sha}`,
    ]);
  });

  it("answers a blob of an open publish question until it is answered", async () => {
    const query = await database();
    const question = await addThreadRow(query, "question", publishQuestion);

    expect(await liveKeysOf(query, [`apps/${app}/${sha}`, `apps/${app}/${otherSha}`])).toEqual([
      `apps/${app}/${sha}`,
    ]);

    await addThreadRow(query, "answer", { target: question });

    expect(await liveKeysOf(query, [`apps/${app}/${sha}`])).toEqual([]);
  });

  it("answers the archive a workspace's backup names", async () => {
    const query = await database();

    await query(
      `insert into workspace (person_id, scope, backup, revision)
      values ($1, 'main', $2, gen_random_uuid())`,
      [ann, JSON.stringify({ id: attempt })],
    );

    const named = `workspaces/${ann}/main/${attempt}.tar.zst`;

    expect(await liveKeysOf(query, [named, `workspaces/${ann}/main/${other}.tar.zst`])).toEqual([
      named,
    ]);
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

  it("answers nothing for keys outside every place", async () => {
    const query = await database();

    expect(
      await liveKeysOf(query, ["", "deleted/keys/1", `apps/not-an-id/${sha}`, "a/b/c/d"]),
    ).toEqual([]);
  });
});
