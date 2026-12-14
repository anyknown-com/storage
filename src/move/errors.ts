export class HasDataError extends Error {
  constructor(personId: string) {
    super(`person ${personId} already has data`);
    this.name = "HasDataError";
  }
}

export class NotImportingError extends Error {
  constructor(personId: string) {
    super(`person ${personId} is not taking an import`);
    this.name = "NotImportingError";
  }
}

export class SavedImportFullError extends Error {
  constructor() {
    super("Saved browser data exceeds the sync limit");
    this.name = "SavedImportFullError";
  }
}
