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

  const [first = 0, second = 0, third = 0] = parts;
  if (first === 0 || first === 10 || first === 127 || first >= 224) return true;
  if (first === 100 && second >= 64 && second <= 127) return true;
  if (first === 169 && second === 254) return true;
  if (first === 172 && second >= 16 && second <= 31) return true;
  if (first === 192 && (second === 0 || second === 168)) return true;
  if (first === 192 && second === 88 && third === 99) return true;
  if (first === 192 && second === 0 && third === 2) return true;
  if (first === 198 && (second === 18 || second === 19)) return true;
  if (first === 198 && second === 51 && third === 100) return true;
  if (first === 203 && second === 0 && third === 113) return true;

  return false;
}

function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;

  const mapped = /::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(normalized);
  if (mapped) return isPrivateIpv4(mapped[1] as string);
  if (normalized.startsWith("::ffff:")) {
    const mappedHex = /^::ffff:([\da-f]{1,4}):([\da-f]{1,4})$/.exec(normalized);
    if (!mappedHex) return true;
    const high = Number.parseInt(mappedHex[1] as string, 16);
    const low = Number.parseInt(mappedHex[2] as string, 16);
    return isPrivateIpv4(`${high >>> 8}.${high & 255}.${low >>> 8}.${low & 255}`);
  }

  const firstHextet = Number.parseInt(normalized.split(":")[0] || "0", 16);
  return (
    firstHextet === 0 ||
    (firstHextet & 0xfe00) === 0xfc00 ||
    (firstHextet & 0xffc0) === 0xfe80 ||
    (firstHextet & 0xff00) === 0xff00 ||
    (firstHextet & 0xffc0) === 0xfec0 ||
    normalized.startsWith("2001:db8:")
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

export interface ResolvedPublicUrl {
  address: string;
  family: 4 | 6;
  hostname: string;
  url: URL;
}

export async function resolvePublicUrl(value: string): Promise<ResolvedPublicUrl> {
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
    return { address: hostname, family: isIP(hostname) as 4 | 6, hostname, url };
  }

  let addresses: { address: string; family: number }[];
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
    if (resolved.family !== 4 && resolved.family !== 6) {
      throw new UnsafeWebhookUrlError("Webhook URL hostname resolved to an unsupported address");
    }
  }

  const address = addresses[0];
  if (!address || (address.family !== 4 && address.family !== 6)) {
    throw new UnsafeWebhookUrlError("Webhook URL hostname could not be resolved");
  }
  return { address: address.address, family: address.family, hostname, url };
}

export async function assertResolvablePublicUrl(value: string): Promise<void> {
  await resolvePublicUrl(value);
}
