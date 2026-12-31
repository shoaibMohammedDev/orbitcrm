import { NextResponse } from "next/server";

const API_ORIGIN = (process.env.API_ORIGIN ?? "http://localhost:3001").replace(/\/+$/, "");

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const upstream = await fetch(`${API_ORIGIN}/api/v1/auth/login`, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  const payload = await upstream.json().catch(() => null);
  const response = NextResponse.json(payload, { status: upstream.status });

  const setCookie = upstream.headers.get("set-cookie");
  if (setCookie) {
    // Forward the opaque session cookie verbatim; the client never inspects its value.
    response.headers.set("set-cookie", setCookie);
  }

  return response;
}