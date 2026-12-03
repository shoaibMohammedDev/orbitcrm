import type { ConfigService } from "@nestjs/config";
import { gmail_v1 } from "@googleapis/gmail";
import { OAuth2Client } from "google-auth-library";

import {
  createGmailApiClient,
  getGmailCredentials,
  GMAIL_SEND_SCOPE,
  DEFAULT_GMAIL_REQUEST_TIMEOUT_MS,
} from "./gmail-api.client";

jest.mock("@googleapis/gmail", () => {
  const send = jest.fn().mockResolvedValue({ data: { id: "gmail-message-1" } });
  return {
    gmail_v1: {
      Gmail: jest
        .fn()
        .mockImplementation((options: unknown) => ({ options, users: { messages: { send } } })),
    },
  };
});

jest.mock("google-auth-library", () => ({
  OAuth2Client: jest.fn().mockImplementation((options: unknown) => ({
    getAccessToken: jest.fn().mockResolvedValue({ token: "ya29.access" }),
    options,
    setCredentials: jest.fn(),
  })),
}));

function firstConstructed<T>(mock: { mock: { results: { value: unknown }[] } }): T {
  const result = mock.mock.results[0];

  if (!result) {
    throw new Error("Expected the constructor to have been called");
  }

  return result.value as T;
}

function optionsOf<T>(mock: { mock: { results: { value: unknown }[] } }): T {
  const value = firstConstructed<{ options: T }>(mock as never);
  return value.options;
}

function config(values: Record<string, string>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

const fullCredentials = {
  GMAIL_CLIENT_ID: "gmail-client-id",
  GMAIL_CLIENT_SECRET: "gmail-client-secret",
  GMAIL_REFRESH_TOKEN: "gmail-refresh-token",
};

describe("gmail api client", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("extracts only complete credential sets", () => {
    expect(getGmailCredentials(config({ GMAIL_CLIENT_ID: "id" }))).toBeNull();
    expect(getGmailCredentials(config(fullCredentials))).toEqual({
      clientId: "gmail-client-id",
      clientSecret: "gmail-client-secret",
      refreshToken: "gmail-refresh-token",
    });
  });

  it("returns no client when credentials are missing", () => {
    expect(createGmailApiClient(config({}))).toBeNull();
    expect(OAuth2Client).not.toHaveBeenCalled();
  });

  it("restricts OAuth to the gmail.send scope", () => {
    createGmailApiClient(config(fullCredentials));
    const auth = firstConstructed<{ setCredentials: jest.Mock }>(jest.mocked(OAuth2Client));

    expect(auth.setCredentials).toHaveBeenCalledWith({
      refresh_token: "gmail-refresh-token",
      scope: GMAIL_SEND_SCOPE,
    });
  });

  it("applies the default timeout to the Gmail API transport", () => {
    createGmailApiClient(config(fullCredentials));
    const options = optionsOf<{ auth: unknown; timeout: number }>(jest.mocked(gmail_v1.Gmail));

    expect(options.auth).toBeDefined();
    expect(options.timeout).toBe(DEFAULT_GMAIL_REQUEST_TIMEOUT_MS);
  });

  it("applies the default timeout to the OAuth token-refresh transport", () => {
    createGmailApiClient(config(fullCredentials));
    const options = optionsOf<{ transporterOptions: { timeout: number } }>(
      jest.mocked(OAuth2Client),
    );

    expect(options.transporterOptions.timeout).toBe(DEFAULT_GMAIL_REQUEST_TIMEOUT_MS);
  });

  it("honors a configured request timeout", () => {
    createGmailApiClient(config({ ...fullCredentials, GMAIL_REQUEST_TIMEOUT_MS: "30000" }), 30000);
    const gmailOptions = optionsOf<{ timeout: number }>(jest.mocked(gmail_v1.Gmail));
    const authOptions = optionsOf<{ transporterOptions: { timeout: number } }>(
      jest.mocked(OAuth2Client),
    );

    expect(gmailOptions.timeout).toBe(30000);
    expect(authOptions.transporterOptions.timeout).toBe(30000);
  });

  it("sends raw messages through users.messages.send", async () => {
    const client = createGmailApiClient(config(fullCredentials));

    await expect(client?.sendRaw("raw-message")).resolves.toBe("gmail-message-1");
    const gmail = firstConstructed<{ users: { messages: { send: jest.Mock } } }>(
      jest.mocked(gmail_v1.Gmail),
    );
    expect(gmail.users.messages.send).toHaveBeenCalledWith({
      requestBody: { raw: "raw-message" },
      userId: "me",
    });
  });

  it("propagates Gmail API failures to the caller", async () => {
    const client = createGmailApiClient(config(fullCredentials));
    const gmail = firstConstructed<{ users: { messages: { send: jest.Mock } } }>(
      jest.mocked(gmail_v1.Gmail),
    );
    gmail.users.messages.send.mockRejectedValueOnce(
      new Error("The operation was aborted due to timeout"),
    );

    await expect(client?.sendRaw("raw-message")).rejects.toThrow(
      "The operation was aborted due to timeout",
    );
  });

  it("fails when the access token cannot be renewed", async () => {
    const client = createGmailApiClient(config(fullCredentials));
    const auth = firstConstructed<{ getAccessToken: jest.Mock }>(jest.mocked(OAuth2Client));
    auth.getAccessToken.mockResolvedValueOnce({ token: null });

    await expect(client?.ensureAccessToken()).rejects.toThrow("Gmail access token is unavailable");
  });
});
