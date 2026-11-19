import { clearPathsOf, type Json, sealInventory, sealWalk } from "../seal";
import type { Store } from "../store";
import type { AppManifest } from "./app";

const paths = clearPathsOf(sealInventory.app_version.manifest);

export const sealManifest = (store: Store, personId: string, manifest: AppManifest) =>
  sealWalk(manifest as Json, paths, (value) => store.vault.seal(personId, value));
