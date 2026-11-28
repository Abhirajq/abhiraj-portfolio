import type { Metadata, Viewport } from "next";
import { Archivo, JetBrains_Mono } from "next/font/google";
import { profile } from "@/content";
import { siteUrl, siteUrlConfigured } from "@/lib/site";
import { siteOpenGraph, siteTitle } from "@/lib/metadata";
import { buildStructuredData, serializeJsonLd } from "@/lib/structured-data";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SkipLink } from "@/components/layout/SkipLink";
import { Cursor } from "@/components/ui/Cursor";
import { RevealObserver } from "@/components/ui/RevealObserver";
import "./globals.css";

const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteTitle, template: `%s · ${profile.name}` },
  description: profile.summary,
  applicationName: profile.name,
  authors: [{ name: profile.name, url: siteUrl }],
  creator: profile.name,
  openGraph: siteOpenGraph,
  twitter: { card: "summary_large_image", title: siteTitle, description: profile.summary },
  // Without a configured canonical URL (src/lib/site.ts) the deployment stays out of search indexes.
  robots: siteUrlConfigured ? { index: true, follow: true } : { index: false, follow: false },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#0c0c0b",
  colorScheme: "dark",
};

/*
 * Static string, no interpolation. Marks JS as available before first paint so reveal styles
 * never hide content without JS. Failsafe: if RevealObserver hasn't marked the page
 * `reveal-ready` within 3.5 s (chunk failed to load, hydration error, very slow device),
 * drop the `js` class so every [data-reveal] element shows.
 */
const jsFlag =
  "(function(){var d=document.documentElement;d.classList.add('js');" +
  "setTimeout(function(){if(!d.classList.contains('reveal-ready'))d.classList.remove('js')},3500)})()";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      // Route changes jump to the top instantly; in-page anchors keep smooth scrolling (Next 16 opt-in).
      data-scroll-behavior="smooth"
      className={`${archivo.variable} ${jetbrains.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: jsFlag }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildStructuredData()) }}
        />
      </head>
      <body id="top">
        <SkipLink />
        <RevealObserver />
        <SiteHeader />
        <main id="main" tabIndex={-1} className="outline-none">
          {children}
        </main>
        <SiteFooter />
        <Cursor />
      </body>
    </html>
  );
}
