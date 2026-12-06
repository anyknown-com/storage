import type { PassUseKind, PassUseWith } from "./types";

export function recipientOf(use: {
  kind: PassUseKind;
  arguments: Record<string, unknown>;
  with?: PassUseWith | null;
}): Record<string, unknown> | null {
  const args = use.arguments;

  if (use.kind === "auth")
    return args.method === "GET" || args.method === "HEAD"
      ? { method: args.method, url: args.url, headers: args.headers ?? {} }
      : null;

  if (use.kind === "fill") return { origin: args.origin };

  if (!use.with) return null;

  return {
    operation: args.operation,
    accountId: args.accountId,
    script: args.script,
    secretName: args.secretName,
    withItemId: use.with.itemId,
    withRevision: use.with.revision,
    withField: use.with.field,
  };
}
