import { updateStatement } from "./update-statement";

function field(name: string, param: string, key = name): string {
  return `${name} = case when $7::jsonb ? '${key}' then ${param} else ${name} end`;
}

export const setStatement = updateStatement("set", {
  from: "state in ('on', 'paused')",
  set: `${field("title", "$9::text")},
    ${field("summary", "$10::text")},
    ${field("instruction", "$11::text")},
    ${field("spec", "$12::jsonb")},
    ${field("scope", "$13::text")},
    ${field("model", "$14::jsonb")},
    ${field("execution_mode", "$16::text", "executionMode")},
    ${field("permission_mode", "$17::text", "permissionMode")},
    next_at = case when state = 'on' then $15::timestamptz end`,
});
