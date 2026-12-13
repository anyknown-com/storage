import { sharedFix, workingFix } from "./delivery";

export const columns = `c.app_id as "appId", c.id, c.number, c.author, c.parent_id as "parentId",
  c.text, c.target, c.version, c.input_seq::int as "inputSeq", c.adopted_seq::int as "adoptedSeq",
  c.created_at as "createdAt"`;

// Viewer reads and replays must not reveal the time of a later unpublished fix.
export const resolution = `case when fix.version is not null then
    (select created_at from app_version where app_id = c.app_id and version = fix.version)
    when c.fixed_in_version is null then c.resolved_at end as "resolvedAt",
  coalesce(fix.version, c.fixed_in_version) as "fixedInVersion",
  shared.version is not null as delivered`;

export const commentFix = (replay = false) => `cross join lateral (
    select ${sharedFix} as version
  ) as shared
  cross join lateral (
    select ${replay ? "shared.version" : `case when $2::uuid is null then ${workingFix} else shared.version end`} as version
  ) as fix`;
