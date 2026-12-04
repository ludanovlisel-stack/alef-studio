import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Noto_Sans_Hebrew } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { PawTrail } from "@/components/brand/PawTrail";

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
  display: "swap",
});

// Headings: a classic serif with Cyrillic (SIL Open Font License)
const cormorant = Cormorant_Garamond({
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

// Noto Sans Hebrew positions nikud correctly; it also catches Hebrew glyphs Manrope lacks
const hebrew = Noto_Sans_Hebrew({
  subsets: ["hebrew"],
  weight: ["400", "500", "600"],
  variable: "--font-noto-hebrew",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "LexIvrit · Студия иврита",
    template: "%s | LexIvrit",
  },
  description: "LexIvrit — студия иврита: индивидуальное обучение ивриту для жизни, учёбы и работы в Израиле.",
  keywords: ["LexIvrit", "иврит", "изучение иврита", "уроки иврита", "Hebrew", "עברית"],
};

export const viewport: Viewport = { themeColor: "#041F24", colorScheme: "dark" };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className={`${manrope.variable} ${hebrew.variable} ${cormorant.variable} font-sans antialiased`}>
        {children}
        <PawTrail />
        <Toaster position="top-right" theme="dark" toastOptions={{ className: "!rounded-2xl !border !border-[rgba(246,230,204,0.2)] !bg-[#0b3c40] !text-[#fff5e5]" }} />
      </body>
    </html>
  );
}
