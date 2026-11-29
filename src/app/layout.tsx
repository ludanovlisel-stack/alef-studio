import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "sonner";

const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-inter",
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
      <body className={`${inter.variable} font-sans antialiased`}>
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
