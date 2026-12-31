export const STANDARD_BODY_LIMIT_BYTES = 100 * 1024;
export const IMPORT_BODY_LIMIT_BYTES = 3 * 1024 * 1024;

const IMPORT_PATH_PREFIX = "/api/v1/imports";

export class BodyTooLargeError extends Error {
  readonly status = 413;

  constructor() {
    super("Payload Too Large");
    this.name = "BodyTooLargeError";
  }
}

export function isImportPath(url: string | undefined): boolean {
  const path = (url ?? "").split("?", 1)[0] ?? "";
  return path === IMPORT_PATH_PREFIX || path.startsWith(`${IMPORT_PATH_PREFIX}/`);
}

export function bodyLimitFor(url: string | undefined): number {
  return isImportPath(url) ? IMPORT_BODY_LIMIT_BYTES : STANDARD_BODY_LIMIT_BYTES;
}

// Applied to the parsed byte buffer as well as Content-Length so chunked requests
// cannot bypass the standard limit and reach the larger JSON parser allowance.
export function assertBodySize(url: string | undefined, byteLength: number): void {
  if (byteLength > bodyLimitFor(url)) {
    throw new BodyTooLargeError();
  }
}
