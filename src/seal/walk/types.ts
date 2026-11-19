import type { Json } from "../text";

export type ClearPaths = readonly string[];

export type Segments = readonly (readonly string[])[];

export type Place = "clear" | "walk" | "seal";

export type Seal = (value: Json) => Promise<string>;

export type Open = (token: string) => Promise<Json>;
