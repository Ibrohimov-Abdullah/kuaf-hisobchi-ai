import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext", "cyrillic"] });

export const metadata: Metadata = {
  title: "Kuaf Hisobchi AI",
  description: "Tashkilot moliyaviy oqimlarini boshqarish: manba → budjet → xarajat. AI yordamchi va Telegram bot.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Kuaf Hisobchi", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0f766e", width: "device-width", initialScale: 1, maximumScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full bg-canvas text-ink">{children}</body>
    </html>
  );
}
