import type { Metadata } from "next";
import type { ReactNode } from "react";

import { ToastProvider } from "@orbitcrm/ui";

import { QueryProvider } from "@/providers/query-provider";
import { ThemeProvider, ThemeScript } from "@/providers/theme-provider";

import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "OrbitCRM — CRM for software teams",
    template: "%s | OrbitCRM",
  },
  description:
    "A multi-tenant CRM workspace for small and medium-sized software and technology companies.",
  applicationName: "OrbitCRM",
  openGraph: {
    type: "website",
    siteName: "OrbitCRM",
    locale: "en_US",
    url: siteUrl,
    title: "OrbitCRM — CRM for software teams",
    description:
      "Keep leads, companies, contacts, deals, and daily work connected in one workspace.",
  },
  twitter: {
    card: "summary_large_image",
    title: "OrbitCRM — CRM for software teams",
    description:
      "Keep leads, companies, contacts, deals, and daily work connected in one workspace.",
  },
};

type RootLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background font-sans text-foreground antialiased">
        <ThemeScript />
        <ThemeProvider>
          <ToastProvider>
            <QueryProvider>{children}</QueryProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
