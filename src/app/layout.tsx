import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, Noto_Sans_Hebrew } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";
import { PawTrail } from "@/components/brand/PawTrail";
import { SITE_URL } from "@/lib/site";
import { isStaging } from "@/lib/stage";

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

const siteDescription = "Индивидуальные уроки иврита онлайн для взрослых и детей от 6 лет: для жизни, учёбы и работы в Израиле.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "LexIvrit · Студия иврита",
    template: "%s | LexIvrit",
  },
  description: siteDescription,
  keywords: ["LexIvrit", "иврит", "изучение иврита", "уроки иврита", "иврит онлайн", "репетитор иврита", "Hebrew", "עברית"],
  // The card a link to the site shows in WhatsApp, Telegram, Facebook; the picture is opengraph-image.jpg next to this file
  openGraph: {
    type: "website",
    locale: "ru_RU",
    siteName: "LexIvrit · Студия иврита",
    title: "LexIvrit · Студия иврита",
    description: siteDescription,
    url: "/",
  },
  twitter: { card: "summary_large_image" },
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
        {isStaging() && (
          <>
            <meta name="robots" content="noindex, nofollow" />
            <div className="sticky top-0 z-[100] bg-[#b4542f] px-4 py-1.5 text-center text-[13px] font-semibold text-white">
              Тестовая версия сайта: отдельная тестовая база, настоящих заявок, учеников и оплат здесь нет
            </div>
          </>
        )}
        {children}
        <PawTrail />
        <Toaster position="top-right" theme="dark" toastOptions={{ className: "!rounded-2xl !border !border-[rgba(246,230,204,0.2)] !bg-[#0b3c40] !text-[#fff5e5]" }} />
      </body>
    </html>
  );
}
