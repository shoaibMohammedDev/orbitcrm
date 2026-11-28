import type { NextConfig } from "next";

const apiOrigin = (process.env.API_ORIGIN || "https://orbitcrm-99b9.onrender.com").replace(
  /\/+$/,
  "",
);

const nextConfig: NextConfig = {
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
