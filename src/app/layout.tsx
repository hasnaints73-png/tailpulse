import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tailpulse.vercel.app"),
  title: "TailPulse — Solana Long-Tail Survival & Narrative Intelligence",
  description:
    "Live Solana launchpad liquidity survival study, narrative rotation terminal, embeddable data-journalism widgets, and Solana RPC verification powered by CoinGecko API.",
  openGraph: {
    title: "TailPulse — Solana Long-Tail Survival & Narrative Intelligence",
    description: "Live Solana launchpad liquidity survival study, narrative rotation terminal, embeddable data-journalism widgets, and Solana RPC verification powered by CoinGecko API.",
    url: "https://tailpulse.vercel.app",
    siteName: "TailPulse",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TailPulse — Solana Long-Tail Survival & Narrative Intelligence",
    description: "Live Solana launchpad liquidity survival study, narrative rotation terminal, embeddable data-journalism widgets, and Solana RPC verification powered by CoinGecko API.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#06090f] text-[#e6edf7] flex flex-col">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
