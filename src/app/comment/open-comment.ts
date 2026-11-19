import type { Store } from "../../store";
import type { AppComment } from "./types";

export async function openComment(
  store: Store,
  ownerId: string,
  comment: AppComment,
): Promise<AppComment> {
  const open = (token: unknown) =>
    token === null ? null : store.vault.open(ownerId, token as string);

  const [text, target] = await Promise.all([open(comment.text), open(comment.target)]);

  return { ...comment, text: text as string, target };
}
