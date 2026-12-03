import type { ConfigService } from "@nestjs/config";

import { createEmailProvider } from "./email-provider.factory";
import type { EmailProvider } from "./email-provider.interface";
import { EmailService } from "./email.service";

jest.mock("./email-provider.factory", () => ({
  createEmailProvider: jest.fn(),
}));

function provider(configured: boolean): EmailProvider {
  return {
    configured,
    name: configured ? "gmail" : "smtp",
    send: jest.fn().mockResolvedValue({ accepted: true }),
  };
}

describe("EmailService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function serviceFor(active: EmailProvider): EmailService {
    jest.mocked(createEmailProvider).mockReturnValue(active);
    return new EmailService({ get: jest.fn() } as unknown as ConfigService);
  }

  it("skips optional mail when no provider is configured", async () => {
    const active = provider(false);
    const service = serviceFor(active);

    await expect(service.send("person@example.com", "Subject", "Body")).resolves.toBeUndefined();
    expect(active.send).not.toHaveBeenCalled();
    await expect(service.sendRequired("person@example.com", "Subject", "Body")).rejects.toThrow(
      "Email delivery is not configured",
    );
  });

  it("passes the same message contract to any provider", async () => {
    const active = provider(true);
    const service = serviceFor(active);

    await service.send("person@example.com", "Subject", "Body", "<p>Body</p>");

    expect(active.send).toHaveBeenCalledWith({
      from: "",
      html: "<p>Body</p>",
      subject: "Subject",
      text: "Body",
      to: "person@example.com",
    });
  });

  it("rethrows required delivery failures", async () => {
    const active = provider(true);
    jest.mocked(active.send).mockRejectedValue(new Error("provider failure"));
    const service = serviceFor(active);

    await expect(service.sendRequired("person@example.com", "Subject", "Body")).rejects.toThrow(
      "provider failure",
    );
  });

  it("exposes the active provider's configured state", () => {
    expect(serviceFor(provider(true)).configured).toBe(true);
    expect(serviceFor(provider(false)).configured).toBe(false);
  });
});
