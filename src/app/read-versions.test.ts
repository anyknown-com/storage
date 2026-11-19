import { describe, expect, it } from "vitest";
import { flow, manifest, withTwoVersions } from "./fixture";
import { readVersions } from "./read-versions";

describe("readVersions", () => {
  it("lists the versions of an app, newest first, with their manifests", async () => {
    const store = await withTwoVersions();

    expect(
      (await readVersions(store, flow)).map(({ version, manifest: files, note }) => ({
        version,
        files,
        note,
      })),
    ).toEqual([
      { version: 2, files: manifest("b"), note: "v2" },
      { version: 1, files: manifest("a"), note: "第一版" },
    ]);
    expect(await readVersions(store, crypto.randomUUID())).toEqual([]);
  });
});
