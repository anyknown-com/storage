import type { SignalOp } from "../signal";

export function signalBody(op: SignalOp, signal: string): string {
  return `jsonb_build_object('op', '${op}', 'signalId', ${signal}.id, 'fields', $7::jsonb,
      'by', $5::text, 'after', jsonb_build_object('title', ${signal}.title,
        'summary', ${signal}.summary, 'instruction', ${signal}.instruction,
        'spec', ${signal}.spec, 'scope', ${signal}.scope, 'model', ${signal}.model,
        'executionMode', ${signal}."executionMode", 'permissionMode', ${signal}."permissionMode",
        'state', ${signal}.state))`;
}
