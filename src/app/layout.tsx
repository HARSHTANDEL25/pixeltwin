import type { Metadata, Viewport } from "next";
import { SiteFooter } from "@/components/sections/SiteFooter";
import { SiteHeader } from "@/components/sections/SiteHeader";
import { DeferredImages } from "@/components/ui/DeferredImages";
import { getFooter, getNavigation } from "@/lib/content";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Isuzu UTE Australia (PixelTwin clone)", template: "%s" },
  description: "Pixel-perfect clone built with PixelTwin.",
  // A copy of someone's real site must never be indexed or mistaken for it in search.
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [navigation, footer] = await Promise.all([getNavigation(), getFooter()]);

  return (
    // Font variables on <html> so the @theme tokens resolve everywhere.
    // Add `antialiased` ONLY if the reference sets -webkit-font-smoothing.
    <html lang="en" className={fontVariables || undefined}>
      <body>
        <SiteHeader {...navigation} />
        {children}
        <SiteFooter {...footer} />
        <DeferredImages />
      </body>
    </html>
  );
}
