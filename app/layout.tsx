import Script from "next/script";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/funnel-display";
import "@fontsource-variable/funnel-sans";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "./globals.css";
import { LangProvider } from "@/components/providers/LangProvider";
import { LoadingScreen } from "@/components/shell/LoadingScreen";
import { TravelProvider } from "@/components/travel/TravelProvider";

const TITLE = "Asteria: find the gap behind the gap";
const DESCRIPTION = "Drop in your notes. Asteria maps what depends on what, then finds the one idea underneath the topic you're stuck on.";

export const metadata: Metadata = {
  title: { default: TITLE, template: "%s · Asteria" },
  description: DESCRIPTION,
  applicationName: "Asteria",
  // Links to the preview picture need the full address. Vercel says which one is live.
  metadataBase: new URL(process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  // The pictures come from app/icon.svg, app/apple-icon.png and app/opengraph-image.png.
  openGraph: { type: "website", siteName: "Asteria", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#0d1130" };

// Runs before paint: skip the intro if already seen this tab session, and apply saved reading prefs.
const prePaint = `try{var d=document.documentElement;if(sessionStorage.getItem('asteria.seenIntro'))d.dataset.intro='seen';var p=JSON.parse(localStorage.getItem('asteria.prefs')||'{}');if(p.font)d.dataset.font=p.font;if(p.motion)d.dataset.motion=p.motion;if(p.scale)d.style.setProperty('--text-scale',p.scale);}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="pre-paint" strategy="beforeInteractive">{prePaint}</Script>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <LangProvider>
          <LoadingScreen />
          <TravelProvider>{children}</TravelProvider>
        </LangProvider>
      </body>
    </html>
  );
}
