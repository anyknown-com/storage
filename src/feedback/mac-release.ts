export type MacReleaseState = "idle" | "requested" | "releasing" | "released" | "failed";

export type MainCommit = {
  sha: string;
  subject: string;
  feedbackId: string | null;
  sensitive: boolean;
};

export type MacRelease = {
  state: MacReleaseState;
  requestedAt: Date | null;
  lastVersion: string | null;
  commits: MainCommit[];
  polledAt: Date | null;
  failure: string | null;
  updatedAt: Date;
};

export type MacReleaseEnd =
  | { state: "released"; version: string }
  | { state: "failed"; failure: string };

export const releaseColumns = `state, requested_at as "requestedAt",
  last_version as "lastVersion", commits, polled_at as "polledAt", failure,
  updated_at as "updatedAt"`;
