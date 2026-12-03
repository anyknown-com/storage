import type { Store } from "../../store";
import { type JsonAttachment, attachmentOf } from "./attachment-of";
import type { Memory, MemoryAttachment } from "./read-memories";

export type JsonMemory = Omit<Memory, "attachments" | "bodyCut"> & {
  attachments: JsonAttachment[];
};

type Opened<Row> = Omit<Row, "attachments"> & Pick<Memory, "attachments" | "bodyCut">;

const nameOf = (attachment: MemoryAttachment) =>
  attachment.kind === "link" ? attachment.name : attachment.file.name;

const byAddedThenName = (a: MemoryAttachment, b: MemoryAttachment) =>
  a.addedAt.getTime() - b.addedAt.getTime() ||
  (nameOf(a) < nameOf(b) ? -1 : nameOf(a) > nameOf(b) ? 1 : 0);

export async function memoryOf<Row extends Omit<JsonMemory, "uses" | "usedAt">>(
  { vault }: Store,
  personId: string,
  { attachments, ...memory }: Row,
  cut: number | null,
): Promise<Opened<Row>> {
  const open = (token: string) => vault.open(personId, token);
  const body = Array.from((await open(memory.body)) as string);
  const bodyCut = cut !== null && body.length > cut;

  const scope = memory.scope && {
    ...memory.scope,
    title: (await open(memory.scope.title)) as string,
  };

  const opened = await Promise.all(attachments.map((attachment) => attachmentOf(attachment, open)));

  return {
    ...memory,
    scope,
    title: (await open(memory.title)) as string,
    when: memory.when === null ? null : ((await open(memory.when)) as string),
    body: body.slice(0, cut ?? undefined).join(""),
    bodyCut,
    attachments: opened.toSorted(byAddedThenName),
  };
}
