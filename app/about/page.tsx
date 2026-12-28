import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronDown } from 'lucide-react';
import ScrollToTopButton from '@/app/components/ScrollToTopButton';

export const metadata: Metadata = {
  title: {
    absolute: '最強調整とは｜回答を再利用できる無料の日程調整アプリ',
  },
  description:
    '最強調整の特徴と使い方を紹介。一度回答した予定を別の調整でも使い回せる「スマートコピー」や固定シフト、Googleカレンダー連携に対応。バンド・サークル・ゼミなどの日程調整を登録不要・基本無料でスムーズに進められます。',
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
    body: '別のイベントで答えた日時ごとの予定を、スマートコピーでワンタップ反映できます。同じ週にいくつ日程調整が重なっても、毎回ゼロから入力し直す必要はありません。',
  },
  {
    num: '02',
    title: '固定シフト・Googleカレンダー連携',
    body: '毎週のバイトや授業は固定シフトに登録して一括反映。任意でGoogleカレンダーと連携すれば、予定が入っている候補枠を自動で「×」にできます。',
    note: '※読み取り専用（calendar.events.readonly）で重複判定のみに使用し、予定の詳細を保存することはありません。',
  },
  {
    num: '03',
    title: '作る側も、送る側も手間いらず',
    body: '期間と曜日を指定した一括作成や深夜枠にも対応。発行された短縮リンクをLINEなどに貼るだけで、全員登録不要ですぐに回答と集計を始められます。',
  },
] as const;

const STEPS = [
  {
    step: '1',
    title: '候補日を選んでイベントを作成',
    body: 'カレンダーからの日付選択はもちろん、期間と曜日を指定した一括作成や日跨ぎの深夜枠にも対応。アカウント登録不要・無料でそのまま作成できます。',
  },
  {
    step: '2',
    title: '短縮リンクをLINEなどで共有',
    body: '作成すると短い共有URLが発行されます。グループのトークルームやチャットに貼るだけで、メンバー全員にすぐ案内できます。',
  },
  {
    step: '3',
    title: 'スマートコピーでサクッと回答・集計',
    body: '参加者はリンクを開いて ◯・△・× を選ぶだけ。スマートコピーや固定シフト、Googleカレンダー連携で素早く入力でき、結果はリアルタイムで集計されます。',
  },
] as const;

const FAQS = [
  {
    q: 'アカウント登録やアプリのインストールは必要ですか？',
    a: '不要です。主催者も回答するメンバーも、ブラウザから登録不要・基本無料でそのまま日程調整を始められます。スマートフォンの「ホーム画面に追加」を使えば、アプリのように素早く開くこともできます。',
  },
  {
    q: 'スマートコピー（回答の再利用）はどうやって使いますか？',
    a: 'いずれかのイベントで一度出欠を回答すると、お使いのブラウザに日時ごとの予定が自動で記憶されます。別のイベントに回答するときにボタンを押すだけで、日時が重なる枠へ前回の回答をまとめて反映できます。',
  },
  {
    q: 'あとから回答を変更したり、別の端末に引き継いだりできますか？',
    a: '同じブラウザからイベントページを開けば、いつでも自分の回答を修正できます。また、設定画面から任意でGoogleログインを行うと、スマートフォンとPCなど複数の端末間で閲覧履歴や固定シフトを同期できます。',
  },
  {
    q: 'LINEのグループでリンクを開いても入力データは消えませんか？',
    a: '消えません。共有リンクをLINEでタップすると、自動で端末の標準ブラウザ（SafariやChromeなど）が立ち上がる仕組みになっています。アプリ内ブラウザのまま回答して後から履歴や記憶データがリセットされるトラブルを防げます。',
  },
  {
    q: 'Googleカレンダーと連携すると、予定の内容が他の人に見られませんか？',
    a: '見られることはありません。カレンダー連携は読み取り専用（calendar.events.readonly）で、ご自身のブラウザ上で「予定が入っている候補枠を自動で×にする」判定にのみ使われます。予定のタイトルや場所などの詳細がサーバーに保存されたり、他の参加者に公開されたりすることは一切ありません。',
  },
] as const;

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: '最強調整',
      url: 'https://www.saikyochousei.app/',
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      inLanguage: 'ja',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'JPY',
      },
      description:
        '並行する複数の日程調整をまたいで使える登録不要・基本無料の日程調整アプリ。一度答えた予定をスマートコピーで再利用でき、固定シフトやGoogleカレンダー連携にも対応。',
    },
    {
      '@type': 'FAQPage',
      mainEntity: FAQS.map(item => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    },
  ],
};

export default function AboutPage() {
  return (
    <main className="max-w-xl mx-auto px-4 pt-10 sm:pt-14 pb-6 space-y-9 sm:space-y-11">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />

      {/* ヒーローセクション */}
      <section className="text-center space-y-5">
        <img
          src="/logo.png"
          alt="最強調整"
          width={949}
          height={254}
          fetchPriority="high"
          decoding="async"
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
            <span className="inline-block text-blue-600 dark:text-blue-400">1発入力</span>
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
          アカペラや軽音のバンド練習、サークルの行事、ゼミや研究室の集まりなど、複数のグループで日程調整が重なる場面にぴったり。主催者もゲストもアカウント登録不要・無料ですぐに使えます。
        </p>
      </section>

      {/* 3つの特徴 */}
      <section className="space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 px-1">
          最強調整でできること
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

      {/* 使い方3ステップ（1枚のカード内に縦ステップラインでコンパクトに整理） */}
      <section className="space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 px-1">
          使い方はかんたん3ステップ
        </h2>
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200/80 dark:border-gray-800 p-5 sm:p-7">
          <ol className="space-y-6">
            {STEPS.map((item, idx) => {
              const isLast = idx === STEPS.length - 1;
              return (
                <li key={item.step} className="relative flex gap-3.5">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-3.5 top-8 -bottom-5 w-px bg-blue-100 dark:bg-blue-900/60"
                    />
                  )}
                  <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums shadow-xs">
                    {item.step}
                  </span>
                  <div className="space-y-1 min-w-0 pt-0.5">
                    <h3 className="text-sm sm:text-base font-extrabold text-gray-900 dark:text-gray-100">
                      {item.title}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* よくある質問（HTMLには全文出力してSEOを強化しつつ、見た目はスリムなアコーディオン） */}
      <section className="space-y-3.5">
        <h2 className="text-base sm:text-lg font-extrabold text-gray-900 dark:text-gray-100 px-1">
          よくある質問
        </h2>
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-200/80 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800 overflow-hidden">
          {FAQS.map(item => (
            <details key={item.q} className="group">
              <summary className="list-none [&::-webkit-details-marker]:hidden cursor-pointer px-5 sm:px-6 py-4 flex items-center justify-between gap-3 hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition-colors">
                <span className="text-sm font-extrabold text-gray-800 dark:text-gray-100 leading-snug">
                  {item.q}
                </span>
                <ChevronDown
                  size={17}
                  className="text-gray-400 dark:text-gray-500 shrink-0 transition-transform duration-200 group-open:rotate-180"
                />
              </summary>
              <div className="px-5 sm:px-6 pb-4 pt-0.5 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                {item.a}
              </div>
            </details>
          ))}
        </div>
      </section>

      <ScrollToTopButton />
    </main>
  );
}
