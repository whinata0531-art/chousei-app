import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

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
    title: '回答をまたいで再利用',
    body: '一度答えた日時ごとの予定を、並行する別のイベントにもワンタップで反映。同じ週の空き時間を何度も入力し直す手間がなくなります。',
  },
  {
    num: '02',
    title: '固定シフト・Googleカレンダー連携',
    body: '毎週のバイトや授業は「固定シフト」に登録して一括反映。任意でGoogleカレンダーと連携すれば、予定が入っている候補枠を自動で「×」にできます。',
    note: '※カレンダー連携は読み取り専用（calendar.events.readonly）でブラウザ上の重複判定のみに使用し、予定の詳細をサーバーに保存することはありません。',
  },
  {
    num: '03',
    title: '短縮リンクを送るだけ、全員登録不要',
    body: '期間と曜日を指定した一括作成や深夜枠にも対応。発行された短いリンクをLINE等に貼るだけで、全員ログインなしですぐに回答・集計できます。',
  },
] as const;

export default function AboutPage() {
  return (
    <main className="max-w-xl mx-auto px-4 pt-10 sm:pt-14 pb-8 space-y-10 sm:space-y-12">
      {/* ヒーローセクション */}
      <section className="text-center space-y-5">
        <img
          src="/logo.png"
          alt="最強調整"
          width={949}
          height={254}
          className="h-11 sm:h-13 w-auto mx-auto object-contain select-none"
        />

        <div className="space-y-3">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 dark:text-gray-100 tracking-tight leading-snug">
            一度答えた予定を、
            <br />
            別の調整でも使い回せる。
          </h1>
          <p className="text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-relaxed max-w-md mx-auto">
            バンド・サークル・ゼミなど、複数の日程調整を並行して進める人のための日程調整アプリ。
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
            アカウント登録不要・ずっと無料
          </p>
        </div>
      </section>

      {/* イントロ紹介カード */}
      <section className="bg-white dark:bg-gray-900 rounded-2xl shadow-xs border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7 space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 leading-snug">
          複数の調整が重なるほど、圧倒的にラクになる
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          従来の日程調整ツールでは、調整のたびに自分の空き時間を入力し直す必要がありました。最強調整では一度回答した予定を再利用できるため、2つ目、3つ目の調整では入力の手間がほぼなくなります。
        </p>
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          アカペラのバンド練習、サークルの行事、ゼミや研究室の集まりなど、調整が重なる場面で真価を発揮します。ゲストは登録不要で、リンクを開いて答えるだけ。主催者もアカウント作成なしでイベントを作成できます。
        </p>
      </section>

      {/* 3つの特徴 */}
      <section className="space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 px-1">
          最強調整の3つの特徴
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

      {/* ボトムCTA */}
      <section className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/90 dark:border-blue-800/60 rounded-2xl p-6 sm:p-8 text-center space-y-4">
        <div className="space-y-1.5">
          <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-gray-100">
            さっそく日程調整をはじめよう
          </h2>
          <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">
            アカウント作成なし・30秒で共有リンクを発行できます。
          </p>
        </div>
        <Link
          href="/"
          className="w-full sm:w-auto sm:min-w-[280px] inline-flex items-center justify-center gap-2 py-4 px-7 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-base font-extrabold rounded-2xl shadow-md shadow-blue-600/20 transition"
        >
          <span>さっそくイベントを作成する</span>
          <ArrowRight size={18} />
        </Link>
      </section>
    </main>
  );
}
