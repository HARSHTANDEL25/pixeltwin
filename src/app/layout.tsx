import type { Metadata, Viewport } from "next";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Site clone", template: "%s | Site clone" },
  description: "Pixel-perfect clone built with site-cloner.",
  // A copy of someone's real site must never be indexed or mistaken for it in search.
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variables on <html> so the @theme tokens resolve everywhere.
    // Shared chrome (SiteHeader / SiteFooter) is mounted here once it's cloned.
    // Add `antialiased` ONLY if the reference sets -webkit-font-smoothing.
    <html lang="en" className={fontVariables || undefined}>
      <body>{children}</body>
    </html>
  );
}
