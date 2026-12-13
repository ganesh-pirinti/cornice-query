import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { env } from "@/lib/env";
import "./globals.css";

const SITE = env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Cornice & Query",
    template: "%s · Cornice & Query",
  },
  description:
    "Cornice and Query: every build you see on CQ reels, documented with the video, the breakdown, the code and a live demo. Watch it, explore it, build it.",
  applicationName: "Cornice & Query",
  icons: { icon: "/assets/cq-favicon.png" },
  openGraph: {
    type: "website",
    url: SITE,
    siteName: "Cornice & Query",
    title: "Cornice & Query",
    description:
      "Every build you see on CQ reels, documented: watch it, explore it, build it.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#040405",
  width: "device-width",
  initialScale: 1,
};

// Runs before paint so the saved theme is applied with no flash.
const THEME_INIT = `try{var t=localStorage.getItem('cq-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
