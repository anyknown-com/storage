export type PurgeWhat = "file" | "memory" | "signal" | "app" | "account";

export type PurgeInventory = {
  keys: string[];
  prefixes: string[];
  appIds: string[];
  workspaceScopes: string[];
  // Polar's customer external_id is the Better Auth user id, so these are the billing ids too.
  authUserIds: string[];
};

// target: the file, memory, signal or app id, or the person id for an account job
export type NewPurgeJob = {
  personId: string;
  id: string;
  what: PurgeWhat;
  target: string;
  inventory: PurgeInventory;
};

export type FrozenRow = { id: string; seq: number };

export type RevokedUpload = { key: string; uploadId: string };

// 2: the job freezes what it deletes; a job without a format is of the old form
export const purgeJobFormat = 2;

export type JobInventory = PurgeInventory & {
  format: number;
  frozenRows: FrozenRow[];
  frozenFileIds: string[];
  frozenMemoryIds: string[];
  revokedUploads: RevokedUpload[];
};

export type PurgeJob = Omit<NewPurgeJob, "inventory"> & {
  inventory: JobInventory;
  step: number;
  state: "open" | "done";
  attempts: number;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export const columns = `person_id as "personId", id, what, target, inventory, step, state, attempts,
  error, created_at as "createdAt", updated_at as "updatedAt"`;
