import { describe, expect, it } from "vitest";
import { createApp } from "./create-app";
import { ann, bob, flow, intend, newApp, withTwoVersions } from "./fixture";
import { readApps } from "./read-apps";
import { readVersions } from "./read-versions";

const notes = "00000000-0000-0000-0000-0000000000e2";

describe("readApps", () => {
  it("lists the person's apps, newest first, with the time of the newest version", async () => {
    const store = await withTwoVersions();
    const { query } = store;

    await intend(query, "a");
    await intend(query, "a", bob);
    await createApp(store, newApp({ id: notes, slug: "notes", title: "筆記" }), {
      id: crypto.randomUUID(),
    });
    await createApp(
      store,
      newApp({ personId: bob, id: crypto.randomUUID(), slug: "bob-app", itemId: null }),
      {
        id: crypto.randomUUID(),
      },
    );

    const [newest] = await readVersions(store, flow);

    expect(
      (await readApps(store, ann)).map(({ id, version, versionAt }) => ({
        id,
        version,
        versionAt,
      })),
    ).toEqual([
      { id: notes, version: 1, versionAt: expect.any(Date) },
      { id: flow, version: 2, versionAt: newest?.createdAt },
    ]);
  });
});
