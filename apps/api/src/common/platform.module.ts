import { randomBytes } from "node:crypto";

import { Global, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { AuditService } from "./audit/audit.service";
import { AuthEmailService } from "./email/auth-email.service";
import { EmailService } from "./email/email.service";
import { TokenCipher } from "./security/token-cipher";
import { WorkspaceRelationChecks } from "./tenancy/workspace-relation-checks";
import { ThrottlerRedisStorage } from "../infrastructure/cache/throttler-redis.storage";

// @Global makes these shared providers visible to every feature module without re-importing it.
@Global()
@Module({
  providers: [
    AuditService,
    AuthEmailService,
    EmailService,
    ThrottlerRedisStorage,
    WorkspaceRelationChecks,
    {
      provide: TokenCipher,
      useFactory: (config: ConfigService) => {
        const key = config.get<string>("INTEGRATION_ENCRYPTION_KEY");

        if (key) {
          const previous = (config.get<string>("INTEGRATION_ENCRYPTION_KEY_PREVIOUS") ?? "")
            .split(",")
            .map((value) => value.trim())
            .filter(Boolean);

          return new TokenCipher(key, previous);
        }

        if (config.get<string>("NODE_ENV") === "production") {
          throw new Error("INTEGRATION_ENCRYPTION_KEY is required in production");
        }

        return new TokenCipher(randomBytes(32).toString("base64"));
      },
      inject: [ConfigService],
    },
  ],
  exports: [
    AuditService,
    AuthEmailService,
    EmailService,
    ThrottlerRedisStorage,
    TokenCipher,
    WorkspaceRelationChecks,
  ],
})
export class PlatformModule {}
