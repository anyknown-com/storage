import type { NewThreadRow, ThreadRow } from "../thread/row";

export type AppVisibility = "private" | "named" | "public";

export type AppBy = "ai" | "person";

export type AppFile = { path: string; size: number; type: string; sha256: string; key: string };

export type AppManifest = { entry: string; files: AppFile[] };

export type StoredApp = {
  id: string;
  slug: string;
  title: string;
  visibility: AppVisibility;
  version: number;
  sharedVersion: number | null;
  itemId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type JsonApp = Omit<StoredApp, "createdAt" | "updatedAt"> &
  Record<"createdAt" | "updatedAt", string>;

export type AppEntry = StoredApp & { versionAt: Date };

export type SlugApp = StoredApp & {
  personId: string;
  ownerEmail: string;
  takenDownAt: Date | null;
};

export type AppVersion = {
  version: number;
  manifest: AppManifest;
  note: string;
  restoredFrom: number | null;
  runId: string | null;
  model: string | null;
  createdAt: Date;
};

export type AppViewerState = { email: string; seenAt: Date | null; signedIn: boolean };

export type AppCommentState = {
  id: string;
  resolved: boolean;
  fixedInVersion: number | null;
  delivered: boolean;
};

export type AppState = Pick<StoredApp, "id" | "visibility" | "version" | "sharedVersion"> & {
  viewers: AppViewerState[];
  comments: AppCommentState[];
};

export type AppBody = {
  appId: string;
  title: string;
  slug: string;
  version: number;
  note: string;
  restoredFrom?: number;
  shared?: number;
  by: AppBy;
};

export type NewApp = {
  personId: string;
  id: string;
  slug: string;
  title: string;
  itemId: string | null;
  manifest: AppManifest;
  note: string;
};

export type AppPublish = {
  personId: string;
  appId: string;
  base: number;
  manifest: AppManifest;
  note: string;
  resolves: string[];
};

export type AppRestore = { personId: string; frameId: string; appId: string; version: number };

export type AppShare = AppRestore & { by: AppBy };

export type AppRow = Pick<NewThreadRow, "id"> &
  Partial<Pick<NewThreadRow, "itemId" | "runId" | "model">>;

export type AppWrite = { app: StoredApp; row: ThreadRow };

export type AppChange = AppWrite | "known" | null;

export const columns = `id, slug, title, visibility, version, shared_version as "sharedVersion",
  item_id as "itemId", created_at as "createdAt", updated_at as "updatedAt"`;

export const slugAppSelect = `select ${columns}, person_id as "personId", taken_down_at as "takenDownAt",
    (select email from person where person.id = app.person_id) as "ownerEmail"
  from app`;
