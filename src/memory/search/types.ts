import type { ThreadKind, ThreadRow } from "../../thread/row";
import type { Memory } from "../read-memories/read-memories";

export type ThreadMentions = { count: number; rows: ThreadRow[] };

export type SearchMemory = Omit<Memory, "uses" | "usedAt">;

export type SearchMemories = { memories: SearchMemory[]; gone: string[] };

export type MemoryUses = Pick<Memory, "uses" | "usedAt">;

export type SearchChunk = {
  seq: number;
  kind: ThreadKind;
  createdAt: Date;
  at: number;
  of: number;
  text: string;
};
