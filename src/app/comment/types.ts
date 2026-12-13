import type { ThreadRow } from "../../thread/row";
import type { AppFrame } from "../receipt/types";

export type AppComment = {
  appId: string;
  id: string;
  number: number | null;
  author: string;
  parentId: string | null;
  text: string;
  target: unknown;
  version: number;
  inputSeq: number | null;
  adoptedSeq: number | null;
  resolvedAt: Date | null;
  fixedInVersion: number | null;
  delivered: boolean;
  createdAt: Date;
};

export type NewComment = Pick<AppComment, "appId" | "id" | "author" | "text" | "version"> & {
  target?: unknown;
  targetLabel?: unknown;
};

export type CommentWrite = { comment: AppComment; row: ThreadRow | null };

export type AppReply = AppFrame & { commentId: string; text: string };

export type AppResolution = AppFrame & { commentId: string; resolved: boolean };

export type AppInput = AppFrame & { text: string; body?: Record<string, unknown> };

export type AppFeedback = AppInput & { version: number; target: unknown; fileIds?: string[] };

export type AppAdoption = AppInput & { commentId: string };

export type AppInputWrite = { row: ThreadRow; known: boolean };
