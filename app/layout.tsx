import type { Metadata } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://soloqrace.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "SoloQ Race — League of Legends Standings",
  description: "Track SoloQ LP gains, streaks, and match history with your friends in League of Legends.",
  openGraph: {
    siteName: "SoloQ Race",
    type: "website",
    title: "SoloQ Race — League of Legends Standings",
    description: "Track SoloQ LP gains, streaks, and match history with your friends in League of Legends.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SoloQ Race — League of Legends Standings",
    description: "Track SoloQ LP gains, streaks, and match history with your friends in League of Legends.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`dark ${inter.variable} ${barlowCondensed.variable}`}
    >
      <body className="font-sans bg-[#090B10] text-slate-100 antialiased min-h-screen flex flex-col">
        <Navbar />
        <div className="flex-1 flex flex-col">
          {children}
        </div>
        <Footer />
      </body>
    </html>
  );
}
