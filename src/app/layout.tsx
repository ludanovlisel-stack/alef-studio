import type { Metadata } from "next";
import { Manrope, Noto_Sans_Hebrew } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const manrope = Manrope({
  subsets: ["latin", "cyrillic"],
  variable: "--font-manrope",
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
    default: "Алеф · Студия иврита",
    template: "%s | Алеф · Студия иврита",
  },
  description: "Профессиональное обучение ивриту с индивидуальным подходом. אלף · סטודיו לעברית",
  keywords: ["иврит", "изучение иврита", "уроки иврита", "Hebrew", "עברית"],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className={`${manrope.variable} ${hebrew.variable} font-sans antialiased`}>
        {children}
        <Toaster position="top-right" toastOptions={{ className: "!rounded-2xl" }} />
      </body>
    </html>
  );
}
