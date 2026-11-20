import type { ThreadKind, ThreadRow } from "../../thread/row";
import type { Memory } from "../read-memories/read-memories";

export type ThreadMentions = { count: number; rows: ThreadRow[] };

export type SearchMemories = { memories: Memory[]; gone: string[] };

export type SearchChunk = {
  seq: number;
  kind: ThreadKind;
  createdAt: Date;
  at: number;
  of: number;
  text: string;
};
