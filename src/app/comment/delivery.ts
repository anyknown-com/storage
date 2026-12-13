type AppParam = "$1" | "$2" | "$3";

const parents = (appId: AppParam, source: "lineage" | "working") => `
    union all
    select coalesce(v.restored_from, v.version - 1)
    from ${source} as l join app_version as v on v.app_id = ${appId} and v.version = l.version
    where v.version > 1 and (v.restored_from is null or v.restored_from < v.version)`;

export const lineage = (appId: AppParam) => `recursive lineage(version) as (
    select shared_version from app where id = ${appId} and shared_version is not null
      and visibility <> 'private' and not purge_pending and taken_down_at is null
    ${parents(appId, "lineage")}
  )`;

export const workingLineage = (appId: AppParam) => `working(version) as (
    select version from app where id = ${appId} and not purge_pending
    ${parents(appId, "working")}
  )`;

// Keep 0056's latest marker (including pre-migration rows) alongside earlier branch fixes.
export const fixes = `case when c.fixed_in_version is null then c.prior_fix_versions
  else array_append(c.prior_fix_versions, c.fixed_in_version) end`;

const fixOn = (source: "lineage" | "working") => `(select max(f.version)
  from unnest(${fixes}) as f(version) where f.version in (select version from ${source}))`;

export const workingFix = fixOn("working");
export const sharedFix = fixOn("lineage");

export const workingResolved = `(c.resolved_at is not null and
  (c.fixed_in_version is null or ${workingFix} is not null))`;
