import type { ServerResponse } from "node:http";

import { NotFoundException, UnauthorizedException } from "@nestjs/common";

import { MetricsController } from "./metrics.controller";

function buildController(values: Record<string, string | undefined>): MetricsController {
  return new MetricsController({ get: (key: string) => values[key] } as never);
}

function buildResponse(): { end: jest.Mock; setHeader: jest.Mock; response: ServerResponse } {
  const end = jest.fn();
  const setHeader = jest.fn();
  return { end, setHeader, response: { end, setHeader } as unknown as ServerResponse };
}

describe("MetricsController", () => {
  it("renders the Prometheus registry with no-store headers when authorized", async () => {
    const { end, response, setHeader } = buildResponse();
    const controller = buildController({
      METRICS_TOKEN: "metrics-secret",
      NODE_ENV: "production",
    });

    await controller.metrics("Bearer metrics-secret", response);

    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect(setHeader).toHaveBeenCalledWith("Content-Type", expect.stringContaining("text/plain"));
    expect(end.mock.calls[0]?.[0]).toContain("orbitcrm_http_requests_total");
  });

  it("hides the endpoint in production when no token is configured", async () => {
    const { response } = buildResponse();
    const controller = buildController({ NODE_ENV: "production" });

    await expect(controller.metrics(undefined, response)).rejects.toBeInstanceOf(NotFoundException);
  });

  it("rejects a missing or wrong token when one is configured", async () => {
    const { response } = buildResponse();
    const controller = buildController({
      METRICS_TOKEN: "metrics-secret",
      NODE_ENV: "production",
    });

    await expect(controller.metrics(undefined, response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(controller.metrics("Bearer wrong", response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(controller.metrics("metrics-secret", response)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("allows local development without a token", async () => {
    const { response } = buildResponse();
    const controller = buildController({ NODE_ENV: "development" });

    await expect(controller.metrics(undefined, response)).resolves.toBeUndefined();
  });
});
