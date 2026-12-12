export type FeedbackState =
  | "received"
  | "fire_failed"
  | "working"
  | "ready"
  | "merge_requested"
  | "merging"
  | "pushed"
  | "deploying"
  | "needs_mac_build"
  | "building"
  | "merged"
  | "no_change"
  | "failed";

export type FeedbackScreen = {
  mode: "ai" | "browse";
  screen: string;
  scope: string | null;
  profile: string | null;
};

export type FeedbackPull = { repo: string; number: number; commit: string; paths?: string[] };

export type StoredFeedback = {
  personId: string;
  id: string;
  text: string;
  screen: FeedbackScreen;
  version: string;
  build: string;
  shotKey: string | null;
  state: FeedbackState;
  sessionUrl: string | null;
  branch: string | null;
  commit: string | null;
  suites: string[];
  pulls: FeedbackPull[];
  summary: string | null;
  cause: string | null;
  unsure: string | null;
  reportHash: string | null;
  madeAt: Date;
  updatedAt: Date;
};

export type DeployingFeedback = Pick<StoredFeedback, "id" | "commit"> & { claimedAt: Date };

export type NewFeedback = Pick<
  StoredFeedback,
  "personId" | "id" | "text" | "screen" | "version" | "build"
> &
  Partial<Pick<StoredFeedback, "shotKey" | "reportHash">>;

export type FeedbackChange = { state: FeedbackState } & Partial<
  Pick<
    StoredFeedback,
    | "sessionUrl"
    | "branch"
    | "commit"
    | "suites"
    | "pulls"
    | "summary"
    | "cause"
    | "unsure"
    | "reportHash"
  >
>;

export const columns = `person_id as "personId", id, text, screen, version, build,
  shot_key as "shotKey", state, session_url as "sessionUrl", branch, commit, suites, pulls,
  summary, cause, unsure, report_hash as "reportHash", made_at as "madeAt",
  updated_at as "updatedAt"`;
