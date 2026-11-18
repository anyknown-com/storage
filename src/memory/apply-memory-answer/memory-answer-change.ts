import type { MemoryContent, MemoryRead, MemoryWho } from "../memory";

type Content = Pick<
  MemoryContent,
  "id" | "scopeId" | "read" | "title" | "when" | "body" | "source"
>;

type Target = { memoryId: string; rev: number };

export type MemoryAnswerChange =
  | { action: "add"; memory: Content }
  | ({ action: "replace"; memory: Content } & Target)
  | ({ action: "set"; scope?: string | null; read?: MemoryRead; source?: MemoryWho } & Target)
  | ({ action: "delete"; source?: MemoryWho } & Target);
