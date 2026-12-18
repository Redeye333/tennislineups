import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-grotesk" });

export const metadata: Metadata = {
  title: { default: "Sawgrass Tennis", template: "%s · Sawgrass Tennis" },
  description: "Match schedule and availability for Sawgrass Country Club tennis teams.",
  icons: { icon: "/brand/sawgrass-badge.png", apple: "/brand/sawgrass-badge.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#005a30",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${grotesk.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
