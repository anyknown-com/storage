import { ann, goal, item } from "./fixture";
import type { PassGrantKey } from "./types";

export const grantKey = (change: Partial<PassGrantKey> = {}): PassGrantKey => ({
  personId: ann,
  goalId: goal,
  itemId: item,
  revision: 1,
  field: "password",
  kind: "auth",
  recipient: { method: "GET", url: "https://api.example.com/me?a=1", headers: {} },
  ...change,
});
