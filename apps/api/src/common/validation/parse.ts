import { BadRequestException } from "@nestjs/common";
import { uuidParamSchema } from "@orbitcrm/validation";
import type { ZodType } from "zod";

export function parseOrBadRequest<T>(schema: ZodType<T>, value: unknown, message: string): T {
  const parsed = schema.safeParse(value);

  if (!parsed.success) {
    throw new BadRequestException(message);
  }

  return parsed.data;
}

export function parseUuidParam(value: string | undefined, label = "identifier"): string {
  return parseOrBadRequest(uuidParamSchema, value, `Invalid ${label}`);
}
