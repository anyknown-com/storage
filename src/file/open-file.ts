import type { Store } from "../store";
import type { StoredFile } from "./file";

export async function openFile<File extends StoredFile>(
  store: Store,
  personId: string,
  file: File,
): Promise<File> {
  return { ...file, name: (await store.vault.open(personId, file.name)) as string };
}
