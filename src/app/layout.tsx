import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { FocusModality } from "@/components/ui/FocusModality";
import { siteConfig } from "@/config/site.config";
import { env } from "@/server/env";
import "./theme.css";

const cormorantGaramond = Cormorant_Garamond({
  variable: "--font-cormorant-garamond",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
});

const jost = Jost({
  variable: "--font-jost",
  subsets: ["latin"],
  weight: ["300", "400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL),
  title: siteConfig.storeName,
  description: siteConfig.tagline,
  // iOS only grants the Push API to a site opened from its own Home Screen icon in standalone
  // mode, never an ordinary Safari tab (see manifest.ts) — this is the meta tag that actually
  // makes "Add to Home Screen" produce that standalone launch instead of a plain bookmark.
  appleWebApp: { capable: true, title: siteConfig.storeName, statusBarStyle: "default" },
  // The tab, bookmark and home-screen icons are Next's file conventions next to this file:
  // favicon.ico (16/32/48 frames), icon.png (512) and apple-icon.png (180), all written by
  // scripts/generate-favicons.mjs. Never add an `icons` entry here: Next only links the
  // file-convention icon.png/apple-icon.png when `metadata.icons` is unset
  // (next/dist/lib/metadata/resolve-metadata.js), so the 7 Oct 2026 `icons` entry for the
  // 16/32 PNGs had silently dropped the apple-touch-icon from every page. The Windows
  // pinned-tile config below is separate (browserconfig.xml).
  other: {
    // Keep in sync with manifest.ts's theme_color and browserconfig.xml's TileColor.
    "msapplication-TileColor": "#3a2f22",
    "msapplication-config": "/browserconfig.xml",
  },
};

// `viewportFit: "cover"` lets the floating buttons read the phone's safe-area insets.
// `themeColor` tints the browser chrome itself on Android/iOS (the address bar area) — keep in
// sync with manifest.ts's theme_color and browserconfig.xml's TileColor.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#3a2f22",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${cormorantGaramond.variable} ${jost.variable} thin-scrollbar h-full antialiased`}
    >
      {/* suppressHydrationWarning: browser extensions (e.g. ColorZilla's cz-shortcut-listen) inject
          attributes onto <body> before React hydrates; this only silences that mismatch on this
          one element, not real hydration bugs in the tree below it. */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <FocusModality />
        {children}
      </body>
    </html>
  );
}
