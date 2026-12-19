import type { MemoryContent, MemoryRead, MemoryWho } from "../memory";

type Content = Pick<
  MemoryContent,
  "id" | "scopeId" | "read" | "title" | "when" | "body" | "source"
>;

type Target = { memoryId: string; rev: number };

type From = { fromSeq?: number | null };

export type MemoryAnswerChange =
  | ({ action: "add"; memory: Content } & From)
  | ({ action: "replace"; memory: Content } & Target & From)
  | ({ action: "set"; scope?: string | null; read?: MemoryRead; source?: MemoryWho } & Target)
  | ({ action: "delete"; source?: MemoryWho } & Target);
