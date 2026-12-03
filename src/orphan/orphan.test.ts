import { describe, expect, it, vi } from "vitest";
import { database } from "./fixture";
import { forgetParked } from "./forget-parked";
import { forgetParkedBefore } from "./forget-parked-before";
import { parkOrphans } from "./park-orphans";
import { readParked } from "./read-parked";

const first = new Date("2026-01-01T00:00:00Z");
const later = new Date("2026-01-08T00:00:00Z");

describe("orphan parking", () => {
  it("first sight is kept when the etag is the same", async () => {
    const query = await database();

    await parkOrphans(query, [{ key: "ann/f1", etag: "e1" }], first);
    await parkOrphans(query, [{ key: "ann/f1", etag: "e1" }], later);

    expect(await readParked(query, ["ann/f1"])).toEqual([
      { key: "ann/f1", etag: "e1", seenAt: first },
    ]);
  });

  it("a new etag restarts the clock", async () => {
    const query = await database();

    await parkOrphans(query, [{ key: "ann/f1", etag: "e1" }], first);
    await parkOrphans(query, [{ key: "ann/f1", etag: "e2" }], later);

    expect(await readParked(query, ["ann/f1"])).toEqual([
      { key: "ann/f1", etag: "e2", seenAt: later },
    ]);
  });

  it("readParked returns only the asked keys", async () => {
    const query = await database();

    await parkOrphans(
      query,
      [
        { key: "ann/f1", etag: "e1" },
        { key: "ann/f2", etag: "e2" },
        { key: "bob/f3", etag: "e3" },
      ],
      first,
    );

    expect(await readParked(query, ["ann/f1", "bob/f3", "cat/f4"])).toEqual([
      { key: "ann/f1", etag: "e1", seenAt: first },
      { key: "bob/f3", etag: "e3", seenAt: first },
    ]);
  });

  it("forgetParked removes them", async () => {
    const query = await database();

    await parkOrphans(
      query,
      [
        { key: "ann/f1", etag: "e1" },
        { key: "ann/f2", etag: "e2" },
      ],
      first,
    );
    await forgetParked(query, ["ann/f1"]);

    expect(await readParked(query, ["ann/f1", "ann/f2"])).toEqual([
      { key: "ann/f2", etag: "e2", seenAt: first },
    ]);
  });

  it("forgetParkedBefore removes only older rows and returns the count", async () => {
    const query = await database();

    await parkOrphans(
      query,
      [
        { key: "ann/f1", etag: "e1" },
        { key: "ann/f2", etag: "e2" },
      ],
      first,
    );
    await parkOrphans(query, [{ key: "ann/f3", etag: "e3" }], later);

    expect(await forgetParkedBefore(query, later)).toBe(2);
    expect(await readParked(query, ["ann/f1", "ann/f2", "ann/f3"])).toEqual([
      { key: "ann/f3", etag: "e3", seenAt: later },
    ]);
    expect(await forgetParkedBefore(query, later)).toBe(0);
  });

  it("empty input sends no query", async () => {
    const query = vi.fn<() => Promise<never[]>>();

    await parkOrphans(query, [], first);
    await forgetParked(query, []);

    expect(await readParked(query, [])).toEqual([]);
    expect(query).not.toHaveBeenCalled();
  });
});
