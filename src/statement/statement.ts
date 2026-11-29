import type { ActionLevel } from "../action/action";

export type StatementReading = {
  environment: "all" | "cloud" | (string & {});
  model: string | null;
  target: string | null;
  kinds: string[];
  groups?: string[];
  level: ActionLevel;
};

export type StatementPattern = { regex: string; level: ActionLevel };

export type StoredStatement = {
  id: string;
  text: string;
  reading: StatementReading;
  patterns: StatementPattern[];
  createdAt: Date;
};

export type NewStatement = Pick<StoredStatement, "text" | "reading" | "patterns">;

export const columns = `id, text, reading, patterns, created_at as "createdAt"`;
