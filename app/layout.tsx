import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { Analytics } from "@vercel/analytics/react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/Toaster";
import { PostHogProvider } from "@/components/PostHogProvider";
import { PostHogPageView } from "@/components/PostHogPageView";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://www.audit-trail.net"),
  title: "Audit Trail - Compliance Infrastructure for Engineering Teams",
  description:
    "Audit Trail connects to GitHub once and silently maps every commit, PR, branch protection, and deployment across 6 frameworks. Built for GRC teams, CISOs, and audit readiness.",
  keywords: [
    "compliance",
    "audit",
    "ISO 27001",
    "NIST CSF",
    "SOC 2",
    "NIST SP 800-53",
    "Essential Eight",
    "PCI DSS",
    "GitHub",
    "security",
    "GRC",
    "CISO",
    "compliance infrastructure",
    "audit trail",
    "audit trail",
    "risk management",
  ],
  icons: {
    icon: "/icon.svg",
  },
  openGraph: {
    title: "Audit Trail - Compliance Infrastructure for Engineering Teams",
    description:
      "Compliance that works in the background. Surfaces when it counts. Six frameworks, zero manual work.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Audit Trail - Compliance Infrastructure for Engineering Teams",
    description:
      "Compliance that works in the background. Surfaces when it counts. Six frameworks, zero manual work.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="overflow-x-hidden">
      <body className={`${inter.className} overflow-x-hidden w-full`}>
        <PostHogProvider>
          <ErrorBoundary>
            <SessionProvider>
              <Suspense fallback={null}>
                <PostHogPageView />
              </Suspense>
              {children}
              <Analytics />
              <Toaster />
            </SessionProvider>
          </ErrorBoundary>
        </PostHogProvider>
      </body>
    </html>
  );
}
