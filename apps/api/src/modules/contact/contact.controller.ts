import { BadRequestException, Body, Controller, Inject, Post } from "@nestjs/common";
import type { ContactInput } from "@orbitcrm/contracts";
import { contactSchema } from "@orbitcrm/validation";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../../common/auth/public.decorator";
import { SkipPermissions } from "../../common/authorization/decorators/skip-permissions.decorator";
import { ContactService } from "./contact.service";

@SkipPermissions()
@Controller("contact")
export class ContactController {
  constructor(@Inject(ContactService) private readonly contact: ContactService) {}

  @Public()
  @Throttle({ contact: { limit: 5, ttl: 600_000, blockDuration: 60_000 } })
  @Post()
  async submit(@Body() body: ContactInput): Promise<void> {
    const parsed = contactSchema.safeParse(body);

    if (!parsed.success) {
      throw new BadRequestException("Invalid contact details");
    }

    await this.contact.submit(parsed.data);
  }
}
