import { Module } from "@nestjs/common";

import { PermissionsGuard } from "../../common/authorization/guards/permissions.guard";
import { WebhookDeliveryResultConsumer } from "../../infrastructure/queue/webhook-delivery-result.consumer";
import { WebhookDeliveryQueue } from "../../infrastructure/queue/webhook-delivery.queue";
import { AuthModule } from "../auth/auth.module";
import { IntegrationsController } from "./integrations.controller";
import { IntegrationsService } from "./integrations.service";

@Module({
  controllers: [IntegrationsController],
  imports: [AuthModule],
  providers: [
    IntegrationsService,
    PermissionsGuard,
    WebhookDeliveryQueue,
    WebhookDeliveryResultConsumer,
  ],
})
export class IntegrationsModule {}
