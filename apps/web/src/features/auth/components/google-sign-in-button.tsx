"use client";

import { useState } from "react";

import { Button } from "@orbitcrm/ui";

import { API_BASE_URL } from "@/lib/api-base-url";

type GoogleSignInButtonProps = {
  intent?: "login" | "link";
  redirectPath?: string;
};

export function GoogleSignInButton({
  intent = "login",
  redirectPath = intent === "link" ? "/account/security" : "/dashboard",
}: GoogleSignInButtonProps) {
  const [pending, setPending] = useState(false);

  function handleClick() {
    setPending(true);

    const url = new URL(`${API_BASE_URL}/auth/google`, window.location.origin);
    url.searchParams.set("redirect", redirectPath);

    if (intent === "link") {
      url.searchParams.set("intent", "link");
    }

    window.location.assign(url.toString());
  }

  return (
    <Button
      className="w-full"
      disabled={pending}
      onClick={handleClick}
      size="lg"
      variant="secondary"
    >
      <GoogleMark />
      {pending
        ? "Redirecting to Google…"
        : intent === "link"
          ? "Link Google account"
          : "Continue with Google"}
    </Button>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="size-4" viewBox="0 0 24 24">
      <path
        d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.92h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.41Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 4.96-.9 6.62-2.36l-3.24-2.54c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.62A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.41 13.94a6 6 0 0 1 0-3.88V7.44H3.06a10 10 0 0 0 0 9.12l3.35-2.62Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.94c1.47 0 2.79.5 3.82 1.5l2.87-2.87A9.63 9.63 0 0 0 12 2a10 10 0 0 0-8.94 5.44l3.35 2.62C7.2 7.7 9.4 5.94 12 5.94Z"
        fill="#EA4335"
      />
    </svg>
  );
}
