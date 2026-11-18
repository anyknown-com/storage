import type { MemoryFileKind } from "../memory";
import type { Memory, MemoryAttachment } from "./read-memories";

type FileAttachment = Extract<MemoryAttachment, { kind: MemoryFileKind }>;

type LinkAttachment = Extract<MemoryAttachment, { kind: "link" }>;

type JsonAttachment =
  | (Omit<FileAttachment, "addedAt"> & { addedAt: string })
  | (Omit<LinkAttachment, "addedAt" | "changedAt"> & { addedAt: string; changedAt: string | null });

export type JsonMemory = Omit<Memory, "attachments"> & { attachments: JsonAttachment[] };

export function memoryOf({ attachments, ...memory }: JsonMemory): Memory {
  return {
    ...memory,
    attachments: attachments.map((attachment) =>
      attachment.kind === "link"
        ? {
            ...attachment,
            addedAt: new Date(attachment.addedAt),
            changedAt: attachment.changedAt === null ? null : new Date(attachment.changedAt),
          }
        : { ...attachment, addedAt: new Date(attachment.addedAt) },
    ),
  };
}
