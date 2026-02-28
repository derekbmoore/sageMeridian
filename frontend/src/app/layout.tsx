import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Sage Meridian | Stories",
  description:
    "Sage Meridian — an AI storyteller that weaves narratives from knowledge, context, and imagination.",
  openGraph: {
    title: "Sage Meridian | Stories",
    description: "AI-powered storytelling with visual narratives.",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh bg-sage-dark font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
