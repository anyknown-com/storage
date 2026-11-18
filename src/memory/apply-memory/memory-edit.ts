import type { MemoryFile, MemoryLink, MemoryRead, MemoryWho } from "../memory";

export type MemoryEdit = { personId: string; by: MemoryWho; memoryId: string } & (
  | { action: "set"; rev?: number; scope?: string | null; read?: MemoryRead }
  | { action: "delete" | "restore"; rev?: number }
  | { action: "attach"; file: MemoryFile }
  | { action: "attach"; link: Pick<MemoryLink, "url" | "raw" | "name" | "hash"> }
  | { action: "detach"; target: string }
  | { action: "link-changed"; url: string; hash: string }
);
