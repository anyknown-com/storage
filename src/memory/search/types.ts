import type { ThreadRow } from "../../thread/row";
import type { Memory } from "../read-memories/read-memories";

export type ThreadMentions = { count: number; rows: ThreadRow[] };

export type SearchMemories = { memories: Memory[]; gone: string[] };
