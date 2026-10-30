import type { Metadata } from "next";
import { Alexandria } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

const alexandria = Alexandria({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-alexandria",
  display: "swap",
});

export const metadata: Metadata = {
  title: "قسط أوفر | Qest Awfar — سوق السيارات الممولة",
  description:
    "المنصة الأولى لبيع وشراء السيارات الممولة. استرد مدفوعاتك السابقة أو انقل الأقساط المتبقية بكل سهولة وشفافية.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className={alexandria.variable}>
      <body className="flex min-h-screen flex-col bg-white text-brand-dark antialiased">
        <LanguageProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <Footer />
        </LanguageProvider>
      </body>
    </html>
  );
}
