import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ActivityTracker from "@/components/ActivityTracker";
import { profile } from "@/lib/profile";
import { SITE_URL } from "@/lib/format";
import "./globals.css";
// Header and search styles live in their own file so edits at the end of globals.css
// (where new features usually append) can't drop them in a merge.
import "./header-search.css";
import "./code-highlight.css";
import "./article-extras.css";
import "./pagination.css";
import "./roadmap.css";
import "./day-plan.css";
import "./companion.css";
import "./interview.css";
import "./site-style.css";
import "./activity.css";

// Cyberpunk theme fonts, self-hosted by next/font and exposed as CSS variables
// that the --font, --font-heading and --font-mono tokens in globals.css read.
const bodyFont = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap",
});
const displayFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${profile.name} · ${profile.role}`, template: `%s · ${profile.name}` },
  description: profile.intro,
  alternates: { types: { "application/rss+xml": "/rss.xml" } },
  // Link-preview images come from the opengraph-image.tsx files (site-wide, per post, per lesson).
  openGraph: { type: "website", siteName: profile.name },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bodyFont.variable} ${displayFont.variable}`}>
      <body>
        <Header />
        <main className="container main">{children}</main>
        <Footer />
        {/* Cookie-free page-view counts; turn on under Analytics in the Vercel project. */}
        <Analytics />
        {/* First-party read time and page activity for /admin/activity (Upstash Redis, no cookies). */}
        <ActivityTracker />
      </body>
    </html>
  );
}
