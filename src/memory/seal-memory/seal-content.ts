import type { Store } from "../../store";
import type { MemoryContent } from "../memory";

export async function sealContent<Content extends Pick<MemoryContent, "title" | "when" | "body">>(
  { vault }: Store,
  personId: string,
  content: Content,
): Promise<Content> {
  return {
    ...content,
    title: await vault.seal(personId, content.title),
    when: await vault.seal(personId, content.when),
    body: await vault.seal(personId, content.body),
  };
}
