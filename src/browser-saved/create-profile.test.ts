import { expect, it } from "vitest";
import { createBrowserSavedProfile, profileLimit } from "./create-profile";
import { other, owner, profile, setup } from "./fixture";

it("pairs at most the profile limit per person and still answers for a paired profile", async () => {
  const store = await setup();

  expect(await createBrowserSavedProfile(store, owner, profile)).toBe("paired");

  for (let n = 1; n < profileLimit; n++) {
    expect(await createBrowserSavedProfile(store, owner, crypto.randomUUID())).toBe("paired");
  }

  expect(await createBrowserSavedProfile(store, owner, crypto.randomUUID())).toBe("full");
  expect(await createBrowserSavedProfile(store, owner, profile)).toBe("paired");
  expect(await createBrowserSavedProfile(store, other, profile)).toBe("paired");
  expect(await createBrowserSavedProfile(store, crypto.randomUUID(), profile)).toBeNull();
});
