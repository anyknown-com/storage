import type { PassUse } from "./types";

const targetKeys = {
  auth: ["method", "url"],
  provision: ["operation", "accountId", "script", "secretName"],
  fill: ["origin"],
} as const;

export const targetOf = (use: Pick<PassUse, "kind" | "arguments">) =>
  targetKeys[use.kind].map((key) => use.arguments[key] ?? null);
