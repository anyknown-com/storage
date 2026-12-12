import type { MainCommit } from "./mac-release";

export type ServerDeployState = "idle" | "requested" | "deploying" | "deployed" | "failed";

export type ServerDeploy = {
  state: ServerDeployState;
  requestedAt: Date | null;
  deployed: string | null;
  runUrl: string | null;
  commits: MainCommit[];
  failure: string | null;
  updatedAt: Date;
};

export type ServerDeployEnd =
  | { state: "deployed"; deployed: string; runUrl: string }
  | { state: "failed"; failure: string; runUrl: string | null };

export const deployColumns = `state, requested_at as "requestedAt", deployed,
  run_url as "runUrl", commits, failure, updated_at as "updatedAt"`;
