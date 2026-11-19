import type { AppVisibility } from "../app";
import type { AppFrame } from "../receipt/types";

export type AppVisibilityChange = AppFrame & { visibility: AppVisibility };

export type AppViewerChange = AppFrame & { email: string };
