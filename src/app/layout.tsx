import type { Metadata, Viewport } from "next";
import {
  Instrument_Sans,
  Jost,
  Spline_Sans_Mono,
} from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaRegister } from "@/components/pwa-register";
import { OfflineIndicator } from "@/components/offline-indicator";
import { ScribbleTransition } from "@/components/ui/scribble-transition";

const jost = Jost({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jost",
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument",
  display: "swap",
});

const splineMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-spline-mono",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "BreakOut — Breaks, together.",
    template: "%s · BreakOut",
  },
  description:
    "BreakOut helps teams plan breaks, keep time honestly, and make breaks social again.",
  applicationName: "BreakOut",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "BreakOut",
    statusBarStyle: "default",
  },
  icons: {
    icon: [
      { url: "/PWA_icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    title: "BreakOut — Breaks, together.",
    description:
      "Plan flexible breaks, start a timer, and coordinate lunch with your circles.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF8F5" },
    { media: "(prefers-color-scheme: dark)", color: "#18120E" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${jost.variable} ${instrumentSans.variable} ${splineMono.variable} min-h-dvh antialiased`}
      >
        <ThemeProvider>
          <OfflineIndicator />
          {children}
          <ScribbleTransition />
          <PwaRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
