import type { ActionLevel } from "../action/action";

export type Permission = { scope: string; kind: string; level: ActionLevel };

export type PermissionBody = Permission & { by: "person" | "answer" | "talk"; question?: string };
