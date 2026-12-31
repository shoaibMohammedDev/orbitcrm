import {
  assertBodySize,
  BodyTooLargeError,
  bodyLimitFor,
  IMPORT_BODY_LIMIT_BYTES,
  isImportPath,
  STANDARD_BODY_LIMIT_BYTES,
} from "./body-limit";

describe("body-limit policy", () => {
  it("keeps the standard 100 KB limit and the larger import allowance", () => {
    expect(STANDARD_BODY_LIMIT_BYTES).toBe(100 * 1024);
    expect(IMPORT_BODY_LIMIT_BYTES).toBe(3 * 1024 * 1024);
    expect(bodyLimitFor("/api/v1/leads")).toBe(STANDARD_BODY_LIMIT_BYTES);
    expect(bodyLimitFor("/api/v1/imports?dryRun=true")).toBe(IMPORT_BODY_LIMIT_BYTES);
    expect(isImportPath("/api/v1/imports")).toBe(true);
    expect(isImportPath("/api/v1/imports/jobs")).toBe(true);
    expect(isImportPath("/api/v1/imports-extra")).toBe(false);
    expect(isImportPath("/api/v1/imports?dryRun=true")).toBe(true);
    expect(isImportPath(undefined)).toBe(false);
  });

  it("accepts a body at the boundary and rejects one byte over", () => {
    expect(() => assertBodySize("/api/v1/auth/login", STANDARD_BODY_LIMIT_BYTES)).not.toThrow();
    expect(() => assertBodySize("/api/v1/auth/login", STANDARD_BODY_LIMIT_BYTES + 1)).toThrow(
      BodyTooLargeError,
    );
  });

  it("enforces the limit without a Content-Length header (chunked bodies)", () => {
    try {
      assertBodySize(undefined, STANDARD_BODY_LIMIT_BYTES + 1);
      throw new Error("expected a size rejection");
    } catch (error) {
      expect(error).toBeInstanceOf(BodyTooLargeError);
      expect((error as BodyTooLargeError).status).toBe(413);
    }
  });

  it("allows import bodies up to the parser allowance", () => {
    expect(() => assertBodySize("/api/v1/imports", 2 * 1024 * 1024)).not.toThrow();
    expect(() => assertBodySize("/api/v1/imports", IMPORT_BODY_LIMIT_BYTES + 1)).toThrow(
      BodyTooLargeError,
    );
  });
});
