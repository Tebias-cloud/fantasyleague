import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import AuthHeader from "@/components/AuthHeader";
import DemoBanner from "@/components/DemoBanner";
import Footer from "@/components/Footer";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SoloQ Race — League of Legends Standings",
  description: "Compite gratis con tus amigos para ver quién sube más ELO en SoloQ de League of Legends.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="dark">
      <body className={`${inter.className} bg-[#090B10] text-slate-100 antialiased min-h-screen flex flex-col`}>
        <DemoBanner />
        <AuthHeader />
        <div className="flex-1 flex flex-col">
          {children}
        </div>
        <Footer />
      </body>
    </html>
  );
}
