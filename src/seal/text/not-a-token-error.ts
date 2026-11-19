export class NotATokenError extends Error {
  constructor() {
    super("a sealed place holds a value that is not sealed text");
    this.name = "NotATokenError";
  }
}
