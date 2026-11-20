export type CutKind = "space" | "cased" | "text-cut-plain";

export type Cut = { end: number; kind: CutKind };
