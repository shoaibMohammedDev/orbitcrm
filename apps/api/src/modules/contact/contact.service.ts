import { Inject, Injectable, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { ContactInput } from "@orbitcrm/contracts";

import { EmailService } from "../../common/email/email.service";

@Injectable()
export class ContactService {
  constructor(
    @Inject(EmailService) private readonly email: EmailService,
    @Inject(ConfigService) private readonly config: ConfigService,
  ) {}

  async submit(input: ContactInput): Promise<void> {
    const destination = this.config.get<string>("CONTACT_EMAIL");

    if (!destination) {
      throw new ServiceUnavailableException("Contact enquiries are not configured");
    }

    const subject =
      input.topic === "pricing" ? "OrbitCRM pricing enquiry" : "OrbitCRM contact enquiry";
    const text = [
      `Name: ${input.name}`,
      `Email: ${input.email}`,
      `Company: ${input.company ?? "—"}`,
      `Topic: ${input.topic}`,
      "",
      input.message,
    ].join("\n");

    try {
      await this.email.sendRequired(destination, subject, text);
    } catch {
      throw new ServiceUnavailableException("Could not deliver your message");
    }
  }
}
