import { describe, expect, it } from "vitest";
import { markDeleting } from "../person-plan/mark-deleting";
import { admitBytes } from "./admit-bytes";
import { ann, cap, database, pending } from "./fixture";

const app = "00000000-0000-0000-0000-0000000000b1";

const manifest = (sizes: [string, number][]) => ({
  entry: "index.html",
  files: sizes.map(([sha256, size]) => ({ path: sha256, size, type: "text/html", sha256 })),
});

describe("admitBytes", () => {
  it("stores a pending row under the cap", async () => {
    const query = await database();

    expect(await admitBytes(query, ann, "upload-1", 400_000, cap)).toEqual({
      personId: ann,
      key: "upload-1",
      bytes: 400_000,
    });
    expect(await pending(query)).toEqual([{ key: "upload-1", bytes: 400_000 }]);
  });

  it("counts other pending rows and refuses past the cap", async () => {
    const query = await database();

    await admitBytes(query, ann, "upload-1", 600_000, cap);

    expect(await admitBytes(query, ann, "upload-2", 500_000, cap)).toBeNull();
    expect(await pending(query)).toEqual([{ key: "upload-1", bytes: 600_000 }]);
  });

  it("replaces the pending row of the same key", async () => {
    const query = await database();

    await admitBytes(query, ann, "upload-1", 600_000, cap);

    expect(await admitBytes(query, ann, "upload-1", 900_000, cap)).not.toBeNull();
    expect(await pending(query)).toEqual([{ key: "upload-1", bytes: 900_000 }]);
  });

  it("counts files, app blobs once per hash and workspace backups", async () => {
    const query = await database();

    await query(
      `insert into file (person_id, id, name, key, media_type, size)
      values ($1, gen_random_uuid(), 'a.txt', 'k', 'text/plain', 300000)`,
      [ann],
    );
    await query(
      `insert into workspace (person_id, scope, revision, bytes) values ($1, 'main', gen_random_uuid(), 200000)`,
      [ann],
    );
    await query(
      `insert into app (id, person_id, slug, title, version) values ($1, $2, 'notes', 'Notes', 2)`,
      [app, ann],
    );
    await query(
      `insert into app_version (app_id, version, manifest, note)
      values ($1, 1, $2, ''), ($1, 2, $3, '')`,
      [
        app,
        JSON.stringify(manifest([["a", 100_000]])),
        JSON.stringify(
          manifest([
            ["a", 100_000],
            ["b", 100_000],
          ]),
        ),
      ],
    );

    expect(await admitBytes(query, ann, "upload-1", 300_001, cap)).toBeNull();
    expect(await admitBytes(query, ann, "upload-1", 300_000, cap)).not.toBeNull();
  });

  it("refuses a person with the deleting mark", async () => {
    const query = await database();

    await markDeleting(query, ann);

    expect(await admitBytes(query, ann, "upload-1", 1, cap)).toBeNull();
    expect(await pending(query)).toEqual([]);
  });
});
