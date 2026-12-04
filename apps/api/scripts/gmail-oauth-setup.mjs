// Interactive helper that mints a Gmail API refresh token for email delivery.
//
// The API already ships a complete Gmail API + OAuth 2.0 email provider
// (see src/common/email/providers/gmail-api.client.ts). The only piece it
// cannot do on its own is the one-time browser consent that produces the
// long-lived refresh token stored in GMAIL_REFRESH_TOKEN. This script performs
// that consent flow locally and prints the value to paste into .env.
//
// Prerequisites (Google Cloud Console):
//   1. Create an OAuth client of type "Desktop app" (recommended) or "Web
//      application". For a Web client, add the printed redirect URI (default
//      http://localhost:<port>/callback) to "Authorized redirect URIs".
//   2. Enable the Gmail API for the project.
//   3. Configure the OAuth consent screen (External, add your test user).
//
// Usage (from the repo root):
//   GMAIL_CLIENT_ID=... GMAIL_CLIENT_SECRET=... pnpm --filter @orbitcrm/api gmail:setup
// or:
//   pnpm --filter @orbitcrm/api gmail:setup -- --client-id ... --client-secret ...
//
// The client id/secret are read from GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET in
// the environment, from CLI flags, or from the repo-root .env file.

import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

import { OAuth2Client } from "google-auth-library";

const GMAIL_SEND_SCOPE = "https://www.googleapis.com/auth/gmail.send";
const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;

const scriptDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(scriptDir, "..", "..", "..");

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--client-id") args.clientId = argv[(i += 1)];
    else if (token === "--client-secret") args.clientSecret = argv[(i += 1)];
    else if (token === "--redirect") args.redirect = argv[(i += 1)];
    else if (token === "--help" || token === "-h") args.help = true;
  }
  return args;
}

// Minimal .env reader so the script works without extra dependencies.
function readDotEnv(path) {
  const values = {};
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch {
    return values;
  }
  for (const line of raw.split("\n")) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i.exec(line);
    if (!match) continue;
    let value = match[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

function openBrowser(url) {
  const platform = process.platform;
  const command = platform === "darwin" ? "open" : platform === "win32" ? "cmd" : "xdg-open";
  const args = platform === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const child = spawn(command, args, { stdio: "ignore", detached: true });
    child.on("error", () => {});
    child.unref();
    return true;
  } catch {
    return false;
  }
}

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.log(
      "Usage: pnpm --filter @orbitcrm/api gmail:setup -- [--client-id ID] [--client-secret SECRET] [--redirect URI]",
    );
    return;
  }

  const dotenv = readDotEnv(resolve(repoRoot, ".env"));
  const clientId = args.clientId || process.env.GMAIL_CLIENT_ID || dotenv.GMAIL_CLIENT_ID;
  const clientSecret =
    args.clientSecret || process.env.GMAIL_CLIENT_SECRET || dotenv.GMAIL_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    fail(
      "Missing GMAIL_CLIENT_ID / GMAIL_CLIENT_SECRET. Pass them as flags, set the env vars, or add them to .env.",
    );
  }

  const redirectUri = args.redirect || `http://localhost:${0}/callback`;
  const usesLoopback = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(
    args.redirect || "http://localhost",
  );

  // When no explicit redirect is given, bind an ephemeral loopback port and use
  // the actual port in the redirect URI (Google allows any loopback port for
  // Desktop clients).
  let server;
  let finalRedirectUri = redirectUri;
  if (!args.redirect) {
    server = createServer();
    await new Promise((res, rej) => {
      server.once("error", rej);
      server.listen(0, "127.0.0.1", res);
    });
    const { port } = server.address();
    finalRedirectUri = `http://localhost:${port}/callback`;
  }

  const oauth = new OAuth2Client(clientId, clientSecret, finalRedirectUri);

  const authUrl = oauth.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [GMAIL_SEND_SCOPE],
    redirect_uri: finalRedirectUri,
  });

  console.log("\nGmail API OAuth setup");
  console.log("---------------------");
  console.log(`Redirect URI: ${finalRedirectUri}`);
  if (!usesLoopback && !args.redirect) {
    console.log("(loopback)");
  }
  console.log("\nOpening the Google consent screen in your browser...");
  console.log("If it does not open, visit:\n");
  console.log(authUrl);
  console.log("");
  openBrowser(authUrl);

  const code = await new Promise((resolveCode, rejectCode) => {
    const timer = setTimeout(
      () => rejectCode(new Error("Timed out waiting for the OAuth callback")),
      DEFAULT_TIMEOUT_MS,
    );

    const finish = (fn, value) => {
      clearTimeout(timer);
      if (server) server.close();
      fn(value);
    };

    if (!server) {
      // Explicit redirect was supplied but we cannot capture it; the user must
      // paste the code. Fall back to reading it from stdin.
      console.log(
        `\nAfter consenting, copy the "code" query parameter from the redirected URL and paste it here:`,
      );
      let buffer = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", (chunk) => {
        buffer += chunk;
        if (buffer.includes("\n")) {
          process.stdin.pause();
          finish(resolveCode, buffer.trim());
        }
      });
      return;
    }

    server.on("request", (req, res) => {
      const url = new URL(req.url, `http://localhost`);
      if (url.pathname !== "/callback") {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }
      const error = url.searchParams.get("error");
      const codeParam = url.searchParams.get("code");
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=UTF-8");
      if (error || !codeParam) {
        res.end(
          `<h2>Authorization failed</h2><p>${error || "No code returned"}. You can close this tab.</p>`,
        );
        finish(rejectCode, new Error(error || "No authorization code returned"));
        return;
      }
      res.end(
        "<h2>Authorization complete</h2><p>You can close this tab and return to the terminal.</p>",
      );
      finish(resolveCode, codeParam);
    });
  });

  let tokens;
  try {
    ({ tokens } = await oauth.getToken(code));
  } catch (error) {
    fail(`Token exchange failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!tokens.refresh_token) {
    fail(
      "Google did not return a refresh token. Revoke prior consent at https://myaccount.google.com/permissions and retry with prompt=consent.",
    );
  }

  console.log("\n✓ Refresh token obtained. Add these to your .env:\n");
  console.log(`EMAIL_PROVIDER=gmail`);
  console.log(`GMAIL_CLIENT_ID=${clientId}`);
  console.log(`GMAIL_CLIENT_SECRET=${clientSecret}`);
  console.log(`GMAIL_REFRESH_TOKEN=${tokens.refresh_token}`);
  console.log(`GMAIL_SENDER_EMAIL=your-verified-address@gmail.com`);
  console.log(
    "\nThen restart the API. The Gmail API provider sends verification and reset emails via gmail.send.",
  );
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
