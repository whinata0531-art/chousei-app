import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { Analytics } from '@vercel/analytics/react';
// 💡 1. 作った警告バーの部品をインポート！
import InAppBrowserWarning from "./components/InAppBrowserWarning";
import LegalReturnTracker from "./components/LegalReturnTracker";
import LegacyDataMerger from "./components/LegacyDataMerger";
import AppFooter from "./components/AppFooter";
import { DOMAIN_MIGRATION_SCRIPT } from "@/lib/domainMigration";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.saikyochousei.app'),
  title: {
    default: '最強調整｜回答を再利用できる日程調整アプリ',
    template: '%s｜最強調整',
  },
  description:
    '最強調整は、並行する複数の日程調整をまたいで使える日程調整アプリ。一度答えた予定を再利用できるので、バンドやサークル、ゼミなど複数のグループで繰り返し調整する人ほど楽になります。登録不要・無料。',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    siteName: '最強調整',
    url: 'https://www.saikyochousei.app',
    title: '最強調整｜回答を再利用できる日程調整アプリ',
    description: '一度答えた予定を、別の調整でも使い回せる日程調整アプリ。登録不要。',
  },
  twitter: {
    card: 'summary',
    title: '最強調整｜回答を再利用できる日程調整アプリ',
    description: '一度答えた予定を、別の調整でも使い回せる日程調整アプリ。登録不要。',
  },
  manifest: '/manifest.json',
  verification: {
    google: [
      'cNO-ZN6RQNJUeYvsDhlZPDeK5IiZq88xxwd9g7D-dkM',
      'ad4dArmbrs4JR7BqCrD2YHP5Ds4LAYgI6ap1BbsRs5U',
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <head>
        <script dangerouslySetInnerHTML={{ __html: DOMAIN_MIGRATION_SCRIPT }} />
      </head>
      <body
        className={`${geistSans.variable} antialiased`}
      >
        <div
          id="app-scroll-container"
          className="h-[100dvh] w-full overflow-y-auto overscroll-y-contain [overflow-anchor:none]"
        >
          {/* 💡 2. bodyの一番上にポンッと置く！ */}
          <InAppBrowserWarning />
          <LegalReturnTracker />
          <LegacyDataMerger />
          
          {children}
          <AppFooter />
        </div>
        <Analytics />
      </body>
    </html>
  );
}
