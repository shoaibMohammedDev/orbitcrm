import type { IncomingMessage } from "node:http";

type RequestWithIp = IncomingMessage & { ip?: string };

/**
 * Express populates `ip` from X-Forwarded-For only for the configured number of trusted
 * proxies; the socket address is the fallback for direct connections.
 */
export function clientIp(request: IncomingMessage): string | undefined {
  return (request as RequestWithIp).ip ?? request.socket.remoteAddress;
}
