import { type Json, openWalk } from "../../seal";
import type { MemoryFileKind, MemoryLink } from "../memory";
import { linkPaths } from "../seal-memory";
import type { MemoryAttachment } from "./read-memories";

type FileAttachment = Extract<MemoryAttachment, { kind: MemoryFileKind }>;

export type JsonAttachment =
  | (Omit<FileAttachment, "addedAt"> & { addedAt: string })
  | { kind: "link"; link: Json };

export async function attachmentOf(
  attachment: JsonAttachment,
  open: (token: string) => Promise<Json>,
): Promise<MemoryAttachment> {
  if (attachment.kind !== "link") {
    const name = (await open(attachment.file.name)) as string;

    return {
      ...attachment,
      file: { ...attachment.file, name },
      addedAt: new Date(attachment.addedAt),
    };
  }

  const [{ url, name, state, addedAt, changedAt }] = (await openWalk(
    [attachment.link],
    linkPaths,
    open,
  )) as MemoryLink[];

  return {
    kind: "link",
    url,
    name,
    state,
    addedAt: new Date(addedAt),
    changedAt: changedAt === null ? null : new Date(changedAt),
  };
}
