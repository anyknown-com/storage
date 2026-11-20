export type StructuralPaths = Readonly<Record<string, string>>;

export type WalkedColumn =
  | { walk: StructuralPaths }
  | {
      walkBy: string;
      walks: Readonly<Record<string, StructuralPaths>>;
      apart?: Readonly<Record<string, StructuralPaths>>;
    };

export type ColumnSeal = "clear" | "sealed" | "sealed-elsewhere" | WalkedColumn;

export type TableSeal = Readonly<Record<string, ColumnSeal>>;
