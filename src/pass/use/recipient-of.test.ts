import { describe, expect, it } from "vitest";
import { authUse, provisionUse } from "./fixture";
import { recipientOf } from "./recipient-of";

describe("recipientOf", () => {
  it("is the method and exact URL for GET and HEAD, and nothing for other methods", () => {
    expect(recipientOf(authUse)).toEqual({
      method: "GET",
      url: "https://api.example.com/me",
      headers: {},
    });
    expect(
      recipientOf({ ...authUse, arguments: { method: "POST", url: "https://a.example" } }),
    ).toBeNull();
  });

  it("is the operation target and the with item for a provision", () => {
    expect(recipientOf(provisionUse)).toEqual({
      operation: "cloudflare-worker-secret",
      accountId: "0123456789abcdef0123456789abcdef",
      script: "ann-worker",
      secretName: "SITE_TOKEN",
      withItemId: provisionUse.with?.itemId,
      withRevision: 1,
      withField: "token",
    });
  });
});
