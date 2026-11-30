import { Global, Module } from "@nestjs/common";

import { RlsContext } from "../../common/tenancy/rls-context";
import { PrismaService } from "./prisma.service";
import { TenantPrisma } from "./tenant-prisma.service";

@Global()
@Module({
  exports: [PrismaService, RlsContext, TenantPrisma],
  providers: [PrismaService, RlsContext, TenantPrisma],
})
export class PrismaModule {}
