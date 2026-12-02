import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@orbitcrm/database";

/*
 * Owns the Prisma connection lifecycle. Nest opens the connection on module init and releases
 * it on module destroy; this destroy hook is the API's only shutdown-like cleanup, so teardown
 * depends on Nest closing modules normally rather than on any signal handling in this service.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(@Inject(ConfigService) config: ConfigService) {
    super({
      adapter: new PrismaPg({
        connectionString: config.getOrThrow<string>("DATABASE_URL"),
      }),
      /*
       * Neon's transaction-mode pooler and cold starts can exceed Prisma's default 2s
       * transaction acquisition window, which surfaces as P2028 and breaks the Google
       * sign-up path. Keep the longer timeout here so every interactive transaction
       * inherits it; per-call options still override these values.
       */
      transactionOptions: {
        maxWait: 10_000,
        timeout: 20_000,
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
