import { describe, expect, it } from "vitest";
import { ann, database, readPerson } from "./fixture";
import { setTerms } from "./set-terms";

describe("setTerms", () => {
  it("stores the version with the time of consent", async () => {
    const query = await database();

    await setTerms(query, ann, "2026-11");

    const person = await readPerson(query);

    expect(person.termsVersion).toBe("2026-11");
    expect(person.termsAt).toBeInstanceOf(Date);
  });

  it("replaces an older version", async () => {
    const query = await database();

    await setTerms(query, ann, "2026-11");
    await setTerms(query, ann, "2026-12");

    expect((await readPerson(query)).termsVersion).toBe("2026-12");
  });
});
