import { delivered } from "./delivery";

export const columns = `c.app_id as "appId", c.id, c.number, c.author, c.parent_id as "parentId",
  c.text, c.target, c.version, c.input_seq::int as "inputSeq", c.adopted_seq::int as "adoptedSeq",
  c.resolved_at as "resolvedAt", c.fixed_in_version as "fixedInVersion", ${delivered} as delivered,
  c.created_at as "createdAt"`;
