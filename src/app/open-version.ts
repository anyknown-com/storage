import { clearPathsOf, type Json, openWalk, sealInventory } from "../seal";
import type { Store } from "../store";
import type { AppManifest, AppVersion } from "./app";

const paths = clearPathsOf(sealInventory.app_version.manifest);

export async function openVersion(
  store: Store,
  personId: string,
  version: AppVersion,
): Promise<AppVersion> {
  const open = (token: string) => store.vault.open(personId, token);

  const [manifest, note] = await Promise.all([
    openWalk(version.manifest as Json, paths, open),
    open(version.note),
  ]);

  return { ...version, manifest: manifest as AppManifest, note: note as string };
}
