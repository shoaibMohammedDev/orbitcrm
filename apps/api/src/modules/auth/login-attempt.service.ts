import { createHash, createHmac } from "node:crypto";

import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { AuthError } from "../../common/auth/auth.error";
import { RedisService } from "../../infrastructure/redis/redis.service";

export const LOGIN_ATTEMPT_LIMIT = 5;
export const LOGIN_LOCKOUT_WINDOW_SECONDS = 15 * 60;

const KEY_DOMAIN = "orbitcrm:login-attempt:";
const LOCKOUT_MESSAGE = "Too many failed sign-in attempts. Try again in 15 minutes.";

export function lockoutError(): AuthError {
  return new AuthError("account_locked", LOCKOUT_MESSAGE, 423);
}

@Injectable()
export class LoginAttemptService {
  constructor(
    @Inject(RedisService) private readonly redis: RedisService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  // Advisory short-circuit so a locked account does not pay for password verification.
  // The authoritative gate is the atomic counter returned by recordFailure().
  async assertNotLocked(email: string): Promise<void> {
    const attempts = await this.redis.getClient().get<number>(this.key(email));

    if (typeof attempts === "number" && attempts >= LOGIN_ATTEMPT_LIMIT) {
      throw lockoutError();
    }
  }

  async recordFailure(email: string): Promise<number> {
    const key = this.key(email);
    const attempts = await this.redis.getClient().incr(key);

    if (attempts === 1) {
      await this.redis.getClient().expire(key, LOGIN_LOCKOUT_WINDOW_SECONDS);
    }

    return attempts;
  }

  async clear(email: string): Promise<void> {
    await this.redis.getClient().del(this.key(email));
  }

  private key(email: string): string {
    const normalized = email.trim().toLowerCase();
    const key = this.config.get<string>("INTEGRATION_ENCRYPTION_KEY");

    if (!key) {
      return `orbitcrm:login-attempts:${createHash("sha256")
        .update(`${KEY_DOMAIN}${normalized}`)
        .digest("hex")}`;
    }

    return `orbitcrm:login-attempts:${createHmac("sha256", key)
      .update(`${KEY_DOMAIN}${normalized}`)
      .digest("hex")}`;
  }
}
