export class NotAChunkError extends Error {
  constructor() {
    super("a chunk array has a token that is dropped, added or out of place");
    this.name = "NotAChunkError";
  }
}
