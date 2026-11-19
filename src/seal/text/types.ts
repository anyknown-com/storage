export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type TextKeys = { current: number; keys: ReadonlyMap<number, CryptoKey> };
