import type { AppFrame } from "../receipt/types";

export type AppRename = AppFrame & { slug: string };

export type AppRenameResult = "written" | "known" | "taken" | null;
