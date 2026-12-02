import { z } from "zod";

import { parseOrBadRequest, parseUuidParam } from "./parse";

describe("parse helpers", () => {
  it("returns parsed data", () => {
    expect(parseOrBadRequest(z.coerce.number().int(), "42", "Invalid")).toBe(42);
  });

  it("throws a BadRequestException for invalid input", () => {
    expect(() => parseOrBadRequest(z.string().uuid(), "nope", "Invalid id")).toThrow("Invalid id");
    expect(() => parseUuidParam("nope", "lead id")).toThrow("Invalid lead id");
  });

  it("accepts valid UUIDs", () => {
    expect(parseUuidParam("11111111-1111-4111-8111-111111111111")).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
  });
});
