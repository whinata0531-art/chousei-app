import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ScrollToTopButton from '@/app/components/ScrollToTopButton';

export const metadata: Metadata = {
  title: {
    absolute: '最強調整とは｜回答を再利用できる日程調整アプリ',
  },
  description:
    '最強調整は、並行する複数の日程調整をまたいで使える日程調整アプリ。一度答えた予定を再利用できるので、バンドやサークル、ゼミなど複数のグループで繰り返し調整する人ほど楽になります。登録不要・無料。',
  alternates: {
    canonical: '/about',
  },
  openGraph: {
    type: 'website',
    locale: 'ja_JP',
    siteName: '最強調整',
    url: 'https://www.saikyochousei.app/about',
    title: '最強調整｜回答を再利用できる日程調整アプリ',
    description: '一度答えた予定を、別の調整でも使い回せる日程調整アプリ。登録不要。',
  },
};

const FEATURES = [
  {
    num: '01',
    title: '過去の回答をそのまま再利用',
    body: '別のイベントで答えた日時ごとの予定を、ワンタップでまとめて反映できます。同じ週にいくつ調整が重なっても、何度も入力し直す必要はありません。',
  },
  {
    num: '02',
    title: '固定シフト・Googleカレンダー連携',
    body: '毎週のバイトや授業は固定シフトに登録して一括反映。任意でGoogleカレンダーと連携すれば、予定が入っている枠を自動で「×」にできます。',
    note: '※読み取り専用（calendar.events.readonly）で重複判定のみに使用し、予定の詳細を保存することはありません。',
  },
  {
    num: '03',
    title: '作る側も、送る側も手間いらず',
    body: '期間と曜日を指定した一括作成や深夜枠にも対応。発行された短縮リンクをLINEなどに貼るだけで、そのまま回答と集計を始められます。',
  },
] as const;

export default function AboutPage() {
  return (
    <main className="max-w-xl mx-auto px-4 pt-10 sm:pt-14 pb-6 space-y-9 sm:space-y-11">
      {/* ヒーローセクション */}
      <section className="text-center space-y-5">
        <img
          src="/logo.png"
          alt="最強調整"
          width={949}
          height={254}
          className="h-11 sm:h-13 w-auto mx-auto object-contain select-none"
        />

        <div className="space-y-3.5">
          <div className="flex justify-center">
            <span className="inline-block text-[11px] font-extrabold tracking-wide text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-500/30 px-3 py-1 rounded-full">
              日程調整アプリ
            </span>
          </div>
          <h1 className="text-[26px] sm:text-3xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight leading-snug">
            スマートコピーで
            <span className="text-blue-600 dark:text-blue-400">1発入力</span>
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-relaxed max-w-md mx-auto">
            一度答えた予定を、別の調整でも使い回せる。
            <br />
            並行する調整が重なるほどラクになります。
          </p>
        </div>

        <div className="pt-2 space-y-2.5">
          <Link
            href="/"
            className="w-full sm:w-auto sm:min-w-[280px] inline-flex items-center justify-center gap-2 py-4 px-7 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-base font-extrabold rounded-2xl shadow-md shadow-blue-600/20 transition"
          >
            <span>さっそくイベントを作成する</span>
            <ArrowRight size={18} />
          </Link>
          <p className="text-xs font-bold text-gray-500 dark:text-gray-400">
            登録不要・基本無料
          </p>
        </div>
      </section>

      {/* イントロ紹介カード */}
      <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 leading-snug">
          複数の調整が重なるほど、ラクになる
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          従来の日程調整ツールでは、イベントごとに自分の空き時間を毎回入力し直す必要がありました。最強調整なら一度回答した予定を次の調整でも再利用できるため、2つ目・3つ目の入力の手間がほとんどかかりません。
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          バンド練習、サークルの行事、ゼミや研究室の集まりなど、複数のグループで調整が重なる場面にぴったり。主催者もゲストもアカウント作成なしですぐに使えます。
        </p>
      </section>

      {/* 3つの特徴 */}
      <section className="space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 px-1">
          できること
        </h2>
        <div className="space-y-3">
          {FEATURES.map(feature => (
            <div
              key={feature.num}
              className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200/80 dark:border-gray-800 p-5 sm:p-6 space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-extrabold tracking-wider text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 rounded-md tabular-nums">
                  {feature.num}
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-gray-100">
                  {feature.title}
                </h3>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {feature.body}
              </p>
              {'note' in feature && (
                <p className="text-[11px] text-gray-500 dark:text-gray-500 leading-relaxed pt-1">
                  {feature.note}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      <ScrollToTopButton />
    </main>
  );
}
