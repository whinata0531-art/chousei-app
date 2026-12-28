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
    default: '最強調整｜Googleカレンダー連携・無料で使える日程調整アプリ',
    template: '%s｜最強調整',
  },
  description:
    '登録・ログイン不要ですぐ使える無料の日程調整アプリ。Googleカレンダー連携で予定を自動反映でき、固定シフトや過去回答の再利用で、複数の調整もまとめてサクッと入力できます。',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    siteName: '最強調整',
    url: 'https://www.saikyochousei.app',
    title: '最強調整｜Googleカレンダー連携・無料で使える日程調整アプリ',
    description:
      '登録・ログイン不要ですぐ使える無料の日程調整アプリ。Googleカレンダー連携で予定を自動反映でき、固定シフトや過去回答の再利用で、複数の調整もまとめてサクッと入力できます。',
  },
  manifest: '/manifest.json',
  verification: {
    google: 'cNO-ZN6RQNJUeYvsDhlZPDeK5IiZq88xxwd9g7D-dkM',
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
