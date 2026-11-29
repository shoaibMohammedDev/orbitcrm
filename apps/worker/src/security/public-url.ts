import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export class UnsafeWebhookUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeWebhookUrlError";
  }
}

function isPrivateIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (
    parts.length !== 4 ||
    parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)
  ) {
    return true;
  }

  const [first = 0, second = 0] = parts;
  if (first === 0 || first === 10 || first === 127 || first >= 224) return true;
  if (first === 100 && second >= 64 && second <= 127) return true;
  if (first === 169 && second === 254) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  if (first === 192 && second === 168) return true;
  if (first === 192 && second === 0) return true;
  if (first === 198 && (second === 18 || second === 19)) return true;

  return false;
}

function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;

  const mapped = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(normalized);
  if (mapped) return isPrivateIpv4(mapped[1] as string);

  const prefix = normalized.slice(0, 3);
  return (
    prefix === "fc0" ||
    prefix === "fc1" ||
    prefix === "fd0" ||
    prefix === "fd1" ||
    prefix === "fe8" ||
    prefix === "fe9" ||
    prefix === "fea" ||
    prefix === "feb" ||
    normalized.startsWith("ff")
  );
}

function isPrivateAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return isPrivateIpv4(address);
  if (version === 6) return isPrivateIpv6(address);
  return true;
}

function assertPublicAddress(address: string): void {
  if (isPrivateAddress(address)) {
    throw new UnsafeWebhookUrlError("Webhook URL must not target a private address");
  }
}

export async function assertResolvablePublicUrl(value: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new UnsafeWebhookUrlError("Invalid webhook URL");
  }

  if (
    url.protocol !== "https:" &&
    !(process.env.NODE_ENV !== "production" && url.protocol === "http:")
  ) {
    throw new UnsafeWebhookUrlError("Webhook URL must use HTTPS");
  }
  if (url.username || url.password) {
    throw new UnsafeWebhookUrlError("Webhook URL must not contain credentials");
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  ) {
    throw new UnsafeWebhookUrlError("Webhook URL must not target a private address");
  }

  if (isIP(hostname)) {
    assertPublicAddress(hostname);
    return;
  }

  let addresses: { address: string }[];
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new UnsafeWebhookUrlError("Webhook URL hostname could not be resolved");
  }

  if (addresses.length === 0) {
    throw new UnsafeWebhookUrlError("Webhook URL hostname could not be resolved");
  }

  for (const resolved of addresses) {
    assertPublicAddress(resolved.address);
  }
}
