import type { ClearPaths, Segments } from "./types";

export const segmentsOf = (paths: ClearPaths): Segments => paths.map((path) => path.split("."));
