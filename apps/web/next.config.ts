import type { NextConfig } from "next";

const apiOrigin = (process.env.API_ORIGIN || "https://orbitcrm-99b9.onrender.com").replace(
  /\/+$/,
  "",
);

const production = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "base-uri 'self'",
              "connect-src 'self'",
              "font-src 'self' data:",
              "form-action 'self'",
              "frame-ancestors 'none'",
              "img-src 'self' data: https:",
              "object-src 'none'",
              `script-src 'self' 'unsafe-inline'${production ? "" : " 'unsafe-eval'"}`,
              "style-src 'self' 'unsafe-inline'",
            ].join("; "),
          },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          ...(production
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ]
            : []),
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        destination: `${apiOrigin}/api/v1/:path*`,
        source: "/api/v1/:path*",
      },
    ];
  },
  reactStrictMode: true,
  transpilePackages: ["@orbitcrm/ui"],
};

export default nextConfig;
