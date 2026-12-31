import type { ServerResponse } from "node:http";

export interface CookieOptions {
  domain?: string;
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  sameSite?: "Lax" | "None" | "Strict";
  secure?: boolean;
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};

  if (!header) {
    return cookies;
  }

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");

    if (separator <= 0) {
      continue;
    }

    const name = part.slice(0, separator).trim();
    const rawValue = part.slice(separator + 1).trim();

    if (!name) {
      continue;
    }

    // A value that is not valid percent-encoding is kept verbatim so the cookie is still usable.
    try {
      cookies[name] = decodeURIComponent(rawValue);
    } catch {
      cookies[name] = rawValue;
    }
  }

  return cookies;
}

export function getCookie(header: string | undefined, name: string): string | undefined {
  return parseCookies(header)[name];
}

export function serializeCookie(name: string, value: string, options: CookieOptions = {}): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];

  parts.push(`Path=${options.path ?? "/"}`);
  parts.push(`SameSite=${options.sameSite ?? "Lax"}`);

  if (options.domain) {
    // Only a hostname shape is accepted; this blocks CRLF and other attribute injection.
    if (!/^\.?[A-Za-z0-9.-]+$/.test(options.domain)) {
      throw new Error("Invalid cookie domain");
    }

    parts.push(`Domain=${options.domain}`);
  }

  // HttpOnly is opt-out, not opt-in, so cookies are not exposed to client-side scripts by default.
  if (options.httpOnly ?? true) {
    parts.push("HttpOnly");
  }

  if (options.secure) {
    parts.push("Secure");
  }

  if (options.maxAge !== undefined) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }

  return parts.join("; ");
}

export function clearCookie(
  name: string,
  path = "/",
  secure = false,
  domain?: string,
  sameSite: "Lax" | "None" | "Strict" = "Lax",
): string {
  return serializeCookie(name, "", {
    httpOnly: true,
    maxAge: 0,
    path,
    sameSite,
    secure,
    ...(domain ? { domain } : {}),
  });
}

export function appendCookies(response: ServerResponse, ...cookies: string[]): void {
  const existing = response.getHeader("Set-Cookie");
  const values = Array.isArray(existing)
    ? existing.map(String)
    : existing === undefined
      ? []
      : [String(existing)];

  response.setHeader("Set-Cookie", [...values, ...cookies]);
}
