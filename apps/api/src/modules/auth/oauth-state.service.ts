import { createHash } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";

import { OAUTH_TRANSACTION_TTL_MS } from "../../common/auth/auth.constants";
import { RedisService } from "../../infrastructure/redis/redis.service";

/*
 * Encrypted OAuth state is client-held, so a captured state/authorization response could
 * otherwise be replayed until its TTL expires. Consuming a one-time Redis marker closes that
 * window without adding server-side state to the transaction itself.
 */
@Injectable()
export class OAuthStateService {
  constructor(@Inject(RedisService) private readonly redis: RedisService) {}

  async consume(state: string): Promise<boolean> {
    const key = `orbitcrm:oauth-state:${createHash("sha256").update(state).digest("hex")}`;
    const result = await this.redis.getClient().set(key, 1, {
      nx: true,
      ex: Math.ceil(OAUTH_TRANSACTION_TTL_MS / 1000),
    });

    return result === "OK";
  }
}
